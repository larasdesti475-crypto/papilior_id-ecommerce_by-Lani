// papilior_id — Edge Function: menerima notifikasi pembayaran dari Midtrans
// lalu mengubah status pesanan secara otomatis.
// PENTING: matikan "Enforce JWT verification" untuk function ini (Midtrans tidak mengirim token login).
// URL function ini dimasukkan ke Midtrans: Settings → Payment → Notification URL.
import { createClient } from "npm:@supabase/supabase-js@2";

async function sha512(text: string) {
  const buf = await crypto.subtle.digest("SHA-512", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  try {
    const n = await req.json();
    const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY")!;

    // 1. Pastikan notifikasi benar-benar dari Midtrans
    const expected = await sha512(`${n.order_id}${n.status_code}${n.gross_amount}${serverKey}`);
    if (expected !== n.signature_key) return new Response("invalid signature", { status: 403 });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: order } = await admin.from("orders").select("id, status, total")
      .eq("midtrans_order_id", n.order_id).single();
    if (!order) return new Response("order not found", { status: 200 });

    if (Math.round(Number(n.gross_amount)) !== order.total) {
      console.error("Jumlah pembayaran tidak cocok", n.order_id, n.gross_amount, order.total);
      return new Response("amount mismatch", { status: 200 });
    }

    const st = n.transaction_status;
    const paid = st === "settlement" || (st === "capture" && n.fraud_status === "accept");
    const failed = st === "expire" || st === "cancel" || st === "deny";

    if (order.status === "menunggu_pembayaran") {
      if (paid) {
        await admin.from("orders").update({ status: "dibayar", payment_type: n.payment_type, paid_at: new Date().toISOString() }).eq("id", order.id);
      } else if (failed) {
        await admin.from("orders").update({ status: "dibatalkan", payment_type: n.payment_type }).eq("id", order.id);
      }
    } else if (paid && order.status === "dibatalkan") {
      // Sangat jarang: pesanan sudah dibatalkan tapi uang masuk → perlu dicek manual oleh admin
      console.error("PERLU CEK MANUAL: pembayaran masuk untuk pesanan yang sudah dibatalkan", n.order_id);
      await admin.from("orders").update({ note: `[PERLU CEK] Pembayaran ${n.payment_type} masuk setelah pesanan dibatalkan` }).eq("id", order.id);
    }
    return new Response("ok");
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 500 });
  }
});
