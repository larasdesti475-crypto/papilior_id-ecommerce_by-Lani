// papilior_id — Edge Function: membuat transaksi Midtrans Snap untuk sebuah pesanan.
// Secrets yang dibutuhkan (Edge Functions → Secrets):
//   MIDTRANS_SERVER_KEY      = Server Key dari dashboard Midtrans (JANGAN ditaruh di website)
//   MIDTRANS_IS_PRODUCTION   = "false" untuk Sandbox, "true" untuk mode asli
// Matikan "Verify JWT" untuk function ini — login pembeli dicek sendiri di bawah (auth.getUser).
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const serverKey = Deno.env.get("MIDTRANS_SERVER_KEY");
    if (!serverKey) return json({ error: "MIDTRANS_SERVER_KEY belum diisi di Secrets" }, 500);
    const isProd = Deno.env.get("MIDTRANS_IS_PRODUCTION") === "true";

    const url = Deno.env.get("SUPABASE_URL")!;
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Silakan login terlebih dahulu" }, 401);

    const { order_id } = await req.json();
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: order } = await admin.from("orders").select("*, order_items(*)")
      .eq("id", order_id).eq("user_id", user.id).single();
    if (!order) return json({ error: "Pesanan tidak ditemukan" }, 404);
    if (order.status !== "menunggu_pembayaran") return json({ error: "Pesanan ini sudah tidak menunggu pembayaran" }, 400);
    if (order.payment_method !== "midtrans") return json({ error: "Pesanan ini memakai transfer manual" }, 400);

    // Token lama masih berlaku → pakai lagi
    if (order.midtrans_token) return json({ token: order.midtrans_token });

    const midtransOrderId = `${order.code}-${Date.now().toString(36)}`;
    const items = order.order_items.map((it: any) => ({
      id: String(it.product_id ?? it.id),
      price: it.price,
      quantity: it.qty,
      name: `${it.product_name}`.slice(0, 50),
    }));
    if (order.shipping_fee > 0) items.push({ id: "ONGKIR", price: order.shipping_fee, quantity: 1, name: "Ongkos kirim" });

    const res = await fetch(`https://app${isProd ? "" : ".sandbox"}.midtrans.com/snap/v1/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: "Basic " + btoa(serverKey + ":"),
      },
      body: JSON.stringify({
        transaction_details: { order_id: midtransOrderId, gross_amount: order.total },
        item_details: items,
        customer_details: {
          first_name: order.recipient_name.slice(0, 50),
          phone: order.phone,
          email: user.email,
          shipping_address: { first_name: order.recipient_name.slice(0, 50), phone: order.phone,
            address: order.address.slice(0, 200), city: order.city, postal_code: order.postal_code, country_code: "IDN" },
        },
        expiry: { unit: "hours", duration: 24 },
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.token) {
      console.error("Midtrans error", data);
      return json({ error: "Gagal membuat pembayaran: " + (data.error_messages?.join(", ") ?? res.status) }, 502);
    }

    await admin.from("orders").update({ midtrans_token: data.token, midtrans_order_id: midtransOrderId }).eq("id", order.id);
    return json({ token: data.token });
  } catch (e) {
    console.error(e);
    return json({ error: "Terjadi kesalahan di server" }, 500);
  }
});
