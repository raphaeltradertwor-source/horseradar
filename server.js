const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const PORT = process.env.PORT || 3000;
const MORALIS_API_KEY = process.env.MORALIS_API_KEY || "";

function num(v, fallback = null) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function safeText(v, fallback = "-") {
  return v ? String(v) : fallback;
}

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status} - ${text}`);
  }

  return res.json();
}

function extractMoralisIcon(metadata) {
  return (
    metadata?.logo ||
    metadata?.image ||
    metadata?.metaplex?.image ||
    metadata?.extensions?.image ||
    metadata?.extensions?.logoURI ||
    null
  );
}

function extractCurveProgressFromMetadata(metadata) {
  const possible =
    metadata?.progress ??
    metadata?.curveProgress ??
    metadata?.pumpfun?.progress ??
    metadata?.pumpfun?.bondingCurveProgress ??
    metadata?.bondingCurveProgress ??
    null;

  const value = num(possible, null);
  if (value === null) return null;

  if (value > 0 && value <= 1) return Math.round(value * 100);
  if (value >= 0 && value <= 100) return Math.round(value);

  return null;
}

async function searchDex(address) {
  try {
    const url = `https://api.dexscreener.com/token-pairs/v1/solana/${address}`;
    const data = await getJson(url);

    if (!Array.isArray(data) || !data.length) return null;

    const pairs = data
      .filter((p) => p.chainId === "solana")
      .sort((a, b) => num(b?.liquidity?.usd, 0) - num(a?.liquidity?.usd, 0));

    if (!pairs.length) return null;

    const pair = pairs[0];

    const liquidity = num(pair?.liquidity?.usd, 0);
    const volume24h = num(pair?.volume?.h24, 0);
    const marketCap = num(pair?.marketCap ?? pair?.fdv, 0);
    const price = num(pair?.priceUsd, null);

    return {
      token: {
        name: safeText(pair?.baseToken?.name),
        symbol: safeText(pair?.baseToken?.symbol),
        address: safeText(pair?.baseToken?.address, address),
        icon: null
      },
      market: {
        price,
        liquidity: liquidity > 0 ? liquidity : null,
        volume24h: volume24h > 0 ? volume24h : null,
        marketCap: marketCap > 0 ? marketCap : null,
        buys24h: num(pair?.txns?.h24?.buys, 0),
        sells24h: num(pair?.txns?.h24?.sells, 0)
      },
      raw: {
        liquidity,
        volume24h,
        marketCap
      }
    };
  } catch (_) {
    return null;
  }
}

async function searchPumpMoralis(address) {
  if (!MORALIS_API_KEY) return null;

  const headers = {
    "X-API-Key": MORALIS_API_KEY,
    accept: "application/json"
  };

  try {
    const metadata = await getJson(
      `https://solana-gateway.moralis.io/token/mainnet/${address}/metadata`,
      headers
    );

    let priceData = null;
    try {
      priceData = await getJson(
        `https://solana-gateway.moralis.io/token/mainnet/${address}/price`,
        headers
      );
    } catch (_) {}

    const icon = extractMoralisIcon(metadata);
    const curveProgress = extractCurveProgressFromMetadata(metadata);

    return {
      token: {
        name: safeText(metadata?.name),
        symbol: safeText(metadata?.symbol),
        address,
        icon
      },
      market: {
        price: num(priceData?.usdPrice),
        liquidity: null,
        volume24h: null,
        marketCap: num(priceData?.fdvUsd),
        buys24h: 0,
        sells24h: 0
      },
      curveProgress
    };
  } catch (_) {
    return null;
  }
}

function buildPumpResponse(address, dexData, pumpData) {
  return {
    source: "pumpfun",
    status: "Pump.fun Token",
    dexConfirmed: false,
    curveProgress: pumpData?.curveProgress ?? null,
    token: {
      name: pumpData?.token?.name || dexData?.token?.name || "-",
      symbol: pumpData?.token?.symbol || dexData?.token?.symbol || "-",
      address,
      icon: pumpData?.token?.icon || null
    },
    market: {
      price: pumpData?.market?.price ?? dexData?.market?.price ?? null,
      liquidity: null,
      volume24h: null,
      marketCap: pumpData?.market?.marketCap ?? dexData?.market?.marketCap ?? null,
      buys24h: 0,
      sells24h: 0
    }
  };
}

function buildDexResponse(address, dexData, pumpData) {
  return {
    source: "dex",
    status: "DEX Active",
    dexConfirmed: true,
    curveProgress: 100,
    token: {
      name: dexData?.token?.name || pumpData?.token?.name || "-",
      symbol: dexData?.token?.symbol || pumpData?.token?.symbol || "-",
      address,
      icon: pumpData?.token?.icon || null
    },
    market: {
      price: dexData?.market?.price ?? pumpData?.market?.price ?? null,
      liquidity: dexData?.market?.liquidity ?? null,
      volume24h: dexData?.market?.volume24h ?? null,
      marketCap: dexData?.market?.marketCap ?? pumpData?.market?.marketCap ?? null,
      buys24h: dexData?.market?.buys24h ?? 0,
      sells24h: dexData?.market?.sells24h ?? 0
    }
  };
}

app.get("/api/scan/:address", async (req, res) => {
  try {
    const address = String(req.params.address || "").trim();

    if (!address) {
      return res.status(400).json({ error: "Missing token address" });
    }

    const dexData = await searchDex(address);
    const pumpData = await searchPumpMoralis(address);

    const hasRealDexLiquidity = (dexData?.raw?.liquidity || 0) > 0;

    if (hasRealDexLiquidity) {
      return res.json(buildDexResponse(address, dexData, pumpData));
    }

    if (pumpData || dexData) {
      return res.json(buildPumpResponse(address, dexData, pumpData));
    }

    return res.status(404).json({ error: "Token not found" });
  } catch (error) {
    return res.status(500).json({
      error: "Scan failed",
      details: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`HorseRadar running at http://localhost:${PORT}`);
});
