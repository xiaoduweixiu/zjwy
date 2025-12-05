import { getStore } from "@netlify/blobs";

const STORE_NAME = "iphone-prices";
const BLOB_KEY = "latest";

// 本地内存存储和标识
let inMemoryPrices = {};
const isLocal = process.env.NETLIFY_DEV === "true";

export default async (req, context) => {
  const store = getStore(STORE_NAME);

  // 处理 GET 请求：返回当前价格
  if (req.method === "GET") {
    // 本地开发环境直接返回内存中的数据
    if (isLocal) {
      return new Response(
        JSON.stringify(inMemoryPrices),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
          },
        }
      );
    }

    // 线上环境读取 Netlify Blobs
    const entry = await store.get(BLOB_KEY, { type: "json" });
    const body = JSON.stringify(entry || {});
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  }

  // 处理 POST 请求：更新价格并需要后台密码
  if (req.method === "POST") {
    const adminKey = process.env.ADMIN_KEY;
    const incomingKey = req.headers.get("x-admin-key");

    if (!adminKey || incomingKey !== adminKey) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    let payload;
    try {
      payload = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ error: "Invalid JSON" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    if (typeof payload !== "object" || payload === null) {
      return new Response(
        JSON.stringify({ error: "Payload must be an object" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8" },
        }
      );
    }

    // 本地开发时写入内存，否则写入 Netlify Blobs
    if (isLocal) {
      inMemoryPrices = payload;
    } else {
      await store.set(BLOB_KEY, JSON.stringify(payload));
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  }

  return new Response("Method Not Allowed", { status: 405 });
};