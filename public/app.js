function formatMoney(v) {
  const n = Number(v);

  if (!Number.isFinite(n) || n === 0) return "N/A";
  if (n >= 1000000000) return "$" + (n / 1000000000).toFixed(2) + "B";
  if (n >= 1000000) return "$" + (n / 1000000).toFixed(2) + "M";
  if (n >= 1000) return "$" + (n / 1000).toFixed(2) + "K";
  if (n < 1) return "$" + n.toFixed(6);

  return "$" + n.toFixed(2);
}

function getRiskScore(data) {
  const liquidity = Number(data?.market?.liquidity || 0);
  const volume = Number(data?.market?.volume24h || 0);
  const source = String(data?.source || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();

  if ((source === "pumpfun" || status.includes("pump.fun")) && liquidity === 0 && volume === 0) {
    return { score: null, label: "Unknown / Early Stage" };
  }

  let score = 100;

  if (source === "pumpfun" || status.includes("pump.fun")) score -= 10;

  if (liquidity > 0) {
    if (liquidity < 10000) score -= 25;
    else if (liquidity < 50000) score -= 12;
  }

  if (volume > 0) {
    if (volume < 10000) score -= 10;
    else if (volume < 50000) score -= 5;
  }

  if (score < 0) score = 0;

  let label = "Safe";
  if (score < 75) label = "Warning";
  if (score < 45) label = "High Risk";

  return { score, label };
}

function getLiquidityStrength(data) {
  const liquidity = Number(data?.market?.liquidity || 0);

  if (!liquidity) return "Unknown";
  if (liquidity > 250000) return "Very Strong";
  if (liquidity > 100000) return "Strong";
  if (liquidity > 25000) return "Moderate";

  return "Weak";
}

function getActivityLevel(data) {
  const buys = Number(data?.market?.buys24h || 0);
  const sells = Number(data?.market?.sells24h || 0);
  const total = buys + sells;

  if (!total) return "Unknown";
  if (total > 5000) return "Very High";
  if (total > 1000) return "High";
  if (total > 200) return "Moderate";

  return "Low";
}

function getContractSafety(data) {
  const source = String(data?.source || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const liquidity = Number(data?.market?.liquidity || 0);

  if (status.includes("pump.fun") || source === "pumpfun") {
    if (liquidity <= 0) return "Curve In Progress";
    return "Check Needed";
  }

  if ((status.includes("dex active") || source === "dex") && liquidity >= 25000) {
    return "Basic Safe";
  }

  if (liquidity > 0) return "Warning";

  return "Unknown";
}

function getTokenStage(data) {
  const source = String(data?.source || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const liquidity = Number(data?.market?.liquidity || 0);
  const volume = Number(data?.market?.volume24h || 0);
  const price = Number(data?.market?.price || 0);

  if (status.includes("pump.fun")) {
    if (price > 0) return "Pump Active";
    return "Pump Early";
  }

  if (source === "pumpfun") {
    if (price > 0) return "Pump Active";
    return "Pump Early";
  }

  if (status.includes("dex active") || source === "dex") {
    if (liquidity > 0) {
      if (volume > 50000) return "DEX Momentum";
      return "DEX Active";
    }
    return "Migration Unconfirmed";
  }

  return "Unknown";
}

function getAlphaProbability(data) {
  const liquidity = Number(data?.market?.liquidity || 0);
  const volume = Number(data?.market?.volume24h || 0);
  const mcap = Number(data?.market?.marketCap || 0);
  const buys = Number(data?.market?.buys24h || 0);
  const sells = Number(data?.market?.sells24h || 0);
  const source = String(data?.source || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const price = Number(data?.market?.price || 0);

  let score = 0;

  if (source === "dex" && liquidity > 0) score += 20;

  if ((source === "pumpfun" || status.includes("pump.fun")) && price > 0) score += 18;

  if (liquidity >= 10000 && liquidity <= 80000) score += 24;
  else if (liquidity > 80000 && liquidity <= 200000) score += 14;
  else if (liquidity > 0 && liquidity < 10000) score += 8;
  else if ((source === "pumpfun" || status.includes("pump.fun")) && liquidity === 0) score += 4;

  if (liquidity > 0 && volume > liquidity) score += 20;
  else if (volume > 10000) score += 12;
  else if (volume > 3000) score += 6;
  else if ((source === "pumpfun" || status.includes("pump.fun")) && volume === 0 && price > 0) score += 4;

  if (mcap > 0 && mcap < 300000) score += 18;
  else if (mcap >= 300000 && mcap < 1000000) score += 10;
  else if ((source === "pumpfun" || status.includes("pump.fun")) && mcap === 0 && price > 0) score += 3;

  if (buys + sells > 0) {
    if (buys > sells) score += 12;
    else if (buys === sells) score += 6;
  } else if ((source === "pumpfun" || status.includes("pump.fun")) && price > 0) {
    score += 4;
  }

  if (score > 100) score = 100;

  let tier = "No Signal";
  let pattern = "No momentum detected";

  if (score >= 80) {
    tier = "High Potential";
    pattern = "Early Momentum";
  } else if (score >= 60) {
    tier = "Promising";
    pattern = "Accumulation Phase";
  } else if (score >= 35) {
    tier = "Watchlist";
    pattern = "Early Activity";
  } else if (score > 0) {
    tier = "Low Potential";
    pattern = "Weak Setup";
  }

  return { score, tier, pattern };
}

function generateTokenReport(data) {
  const liquidity = Number(data?.market?.liquidity || 0);
  const volume = Number(data?.market?.volume24h || 0);
  const mcap = Number(data?.market?.marketCap || 0);
  const source = String(data?.source || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const price = Number(data?.market?.price || 0);

  let marketPositionText = "";
  let liquidityText = "";
  let volumeText = "";
  let capText = "";
  let assessmentText = "";

  if (status.includes("pump.fun") || source === "pumpfun") {
    marketPositionText =
      "This token is still being treated as part of the Pump.fun lifecycle. A full DEX migration should not be assumed until liquidity is clearly confirmed.";
  } else if ((status.includes("dex active") || source === "dex") && liquidity > 0) {
    marketPositionText =
      "The token is currently trading on a decentralized exchange, and liquidity appears to be established.";
  } else if ((status.includes("dex active") || source === "dex") && liquidity <= 0) {
    marketPositionText =
      "The token shows signs of DEX indexing, but liquidity is not currently confirmed. Migration status should be treated with caution.";
  } else {
    marketPositionText =
      "The current market position could not be classified with full confidence from the available data.";
  }

  if (liquidity === 0) {
    liquidityText =
      "Liquidity data is not currently available. This means market depth and migration confirmation are still uncertain.";
  } else if (liquidity < 20000) {
    liquidityText =
      "Liquidity is currently low, which can result in higher volatility and slippage during trades.";
  } else if (liquidity < 100000) {
    liquidityText =
      "Liquidity is moderate, allowing trading activity but still leaving the token exposed to volatility.";
  } else {
    liquidityText =
      "Liquidity is strong, providing better support for trading activity and price stability.";
  }

  if (volume === 0) {
    if (price > 0 && (status.includes("pump.fun") || source === "pumpfun")) {
      volumeText =
        "The token has price visibility, but full trading activity data is still limited. This is common in earlier Pump.fun stages.";
    } else {
      volumeText =
        "Trading activity data is limited at the moment, so market participation cannot be fully measured.";
    }
  } else if (volume < 5000) {
    volumeText =
      "Trading activity appears low, suggesting limited market participation.";
  } else if (volume < 20000) {
    volumeText =
      "Trading activity is moderate, indicating some market interest.";
  } else {
    volumeText =
      "Trading activity is high, showing strong participation from traders.";
  }

  if (mcap === 0) {
    capText =
      "Market capitalization is not currently available, so project size cannot yet be classified accurately.";
  } else if (mcap < 100000) {
    capText =
      "The project currently falls within the microcap category, which typically carries higher risk and higher volatility.";
  } else if (mcap < 1000000) {
    capText =
      "The token is positioned as a small-cap asset within the market.";
  } else {
    capText =
      "The token has reached a larger market capitalization, indicating a more established market position.";
  }

  if ((status.includes("pump.fun") || source === "pumpfun") && liquidity === 0) {
    assessmentText =
      "This token should still be considered an early-stage Pump.fun asset. Since liquidity is not confirmed, a completed migration or stable market structure should not yet be assumed.";
  } else if ((status.includes("dex active") || source === "dex") && liquidity > 0) {
    assessmentText =
      "Based on the available data, this token appears to be trading on an established decentralized market, but it should still be treated as speculative depending on liquidity depth and market activity.";
  } else {
    assessmentText =
      "Based on the available on-chain data, this token should be treated as a speculative asset. Traders should evaluate liquidity depth, activity level and project maturity before making decisions.";
  }

  return `
    <b>Market Position</b><br>
    ${marketPositionText}<br><br>

    <b>Liquidity Analysis</b><br>
    ${liquidityText}<br><br>

    <b>Trading Activity</b><br>
    ${volumeText}<br><br>

    <b>Market Capitalization</b><br>
    ${capText}<br><br>

    <b>General Assessment</b><br>
    ${assessmentText}
  `;
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.innerText = value;
}

function updateGauge(score, tier, pattern) {
  const scoreEl = document.getElementById("alphaScore");
  const tierEl = document.getElementById("alphaTier");
  const signalEl = document.getElementById("alphaSignal");
  const needleEl = document.getElementById("gaugeNeedle");
  const progressEl = document.getElementById("gaugeProgress");
  const patternEl = document.getElementById("alphaPattern");

  if (scoreEl) scoreEl.innerText = `${score}%`;
  if (tierEl) tierEl.innerText = tier;
  if (signalEl) signalEl.innerText = pattern;
  if (patternEl) patternEl.innerText = pattern;

  if (progressEl) {
    const totalLength = 377;
    const offset = totalLength - (totalLength * score / 100);
    progressEl.style.strokeDashoffset = offset;
  }

  if (needleEl) {
    const angle = -90 + (180 * score / 100);
    needleEl.setAttribute("transform", `rotate(${angle} 160 170)`);
  }
}

function toggleReport() {
  const wrap = document.getElementById("tokenReportWrap");
  const btn = document.getElementById("reportToggleBtn");

  if (!wrap || !btn) return;

  if (wrap.classList.contains("reportVisible")) {
    wrap.classList.remove("reportVisible");
    wrap.classList.add("reportHidden");
    btn.innerText = "View AI Analysis";
  } else {
    wrap.classList.remove("reportHidden");
    wrap.classList.add("reportVisible");
    btn.innerText = "Hide AI Analysis";
  }
}

async function scanToken() {
  const input = document.getElementById("token");
  const address = input ? input.value.trim() : "";

  if (!address) {
    alert("Paste token address");
    return;
  }

  try {
    const res = await fetch(`/api/scan/${address}`);
    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "Token not found");
      return;
    }

    setText("tokenName", data.token?.name || "-");
    setText("tokenSymbol", data.token?.symbol || "-");
    setText("tokenSource", data.source || "-");
    setText("tokenStatus", data.status || "-");

    setText("price", formatMoney(data.market?.price));
    setText("liquidity", formatMoney(data.market?.liquidity));
    setText("volume", formatMoney(data.market?.volume24h));
    setText("mcap", formatMoney(data.market?.marketCap));

    const iconEl = document.getElementById("tokenIcon");
    if (iconEl) {
      if (data.token?.icon) {
        iconEl.src = data.token.icon;
        iconEl.onload = () => { iconEl.style.display = "block"; };
        iconEl.onerror = () => { iconEl.style.display = "none"; };
      } else {
        iconEl.src = "";
        iconEl.style.display = "none";
      }
    }

    const risk = getRiskScore(data);
    const riskEl = document.getElementById("riskScore");

    if (riskEl) {
      riskEl.classList.remove("risk-low", "risk-medium", "risk-high", "risk-unknown");

      if (risk.label === "Unknown / Early Stage") {
        riskEl.innerText = "Unknown / Early Stage";
        riskEl.classList.add("risk-unknown");
      } else {
        riskEl.innerText = `${risk.score}/100 • ${risk.label}`;

        if (risk.label === "Safe") riskEl.classList.add("risk-low");
        else if (risk.label === "Warning") riskEl.classList.add("risk-medium");
        else riskEl.classList.add("risk-high");
      }
    }

    const liquidityStrength = getLiquidityStrength(data);
    const activityLevel = getActivityLevel(data);
    const contractSafety = getContractSafety(data);
    const tokenStage = getTokenStage(data);

    setText("liquidityStrength", liquidityStrength);
    setText("activityLevel", activityLevel);
    setText("contractSafety", contractSafety);
    setText("tokenStage", tokenStage);

    const safetyEl = document.getElementById("contractSafety");
    if (safetyEl) {
      safetyEl.classList.remove("safety-safe", "safety-warning", "safety-unknown");

      if (contractSafety === "Basic Safe") safetyEl.classList.add("safety-safe");
      else if (
        contractSafety === "Warning" ||
        contractSafety === "Check Needed" ||
        contractSafety === "Curve In Progress"
      ) {
        safetyEl.classList.add("safety-warning");
      } else {
        safetyEl.classList.add("safety-unknown");
      }
    }

    const alpha = getAlphaProbability(data);
    updateGauge(alpha.score, alpha.tier, alpha.pattern);

    const reportEl = document.getElementById("tokenReport");
    if (reportEl) {
      reportEl.innerHTML = generateTokenReport(data);
    }

  } catch (err) {
    console.log("scanToken error:", err);
    alert("Scan failed");
  }
}

function connectWallet() {
  alert("HorseRadar PRO is coming soon. Early users will unlock advanced analytics and live alpha alerts.");
}
