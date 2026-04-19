// Design tokens for Lo Compro o No
// Health-focused palette: deep greens, warm neutrals, clear verdict colors

const colors = {
  light: {
    // Legacy aliases
    text: "#1a1a2e",
    tint: "#16a34a",

    // Core surfaces
    background: "#f8f9f4",
    foreground: "#1a1a2e",

    // Cards / elevated surfaces
    card: "#ffffff",
    cardForeground: "#1a1a2e",

    // Primary — forest green for healthy/buy
    primary: "#16a34a",
    primaryForeground: "#ffffff",

    // Secondary — light sage
    secondary: "#dcfce7",
    secondaryForeground: "#14532d",

    // Muted
    muted: "#f1f5f1",
    mutedForeground: "#6b7280",

    // Accent
    accent: "#ecfdf5",
    accentForeground: "#065f46",

    // Destructive — red for no_compro
    destructive: "#dc2626",
    destructiveForeground: "#ffffff",

    // Borders
    border: "#e5e7e5",
    input: "#e5e7e5",

    // Verdict colors
    verdictGreen: "#16a34a",
    verdictYellow: "#d97706",
    verdictRed: "#dc2626",

    // Nutrient level badge colors
    levelLow: "#16a34a",
    levelLowBg: "#dcfce7",
    levelMid: "#d97706",
    levelMidBg: "#fef3c7",
    levelHigh: "#dc2626",
    levelHighBg: "#fee2e2",

    // Score gauge
    scoreGood: "#16a34a",
    scoreOk: "#d97706",
    scoreBad: "#dc2626",

    // Tab bar
    tabBarBackground: "#ffffff",
    tabBarBorder: "#e5e7e5",
  },

  radius: 12,
};

export default colors;
