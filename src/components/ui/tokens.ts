export const designTokens = {
  colors: {
    primary: "#0859B6",
    navigation: "#14263D",
    canvas: "#F5F7FA",
    surface: "#FFFFFF",
    text: "#172B40",
    success: "#11664D",
    error: "#A12222",
  },
  layout: {
    spacingUnitPx: 8,
    borderRadiusPx: 6,
    sidebarWidthPx: 224,
    headerHeightPx: 60,
    desktopGutterPx: 24,
    mobileTouchTargetMinPx: 44,
    mobileNavMaxWidthPx: 767,
    breakpointsPx: {
      mobile: 360,
      tablet: 768,
      laptop: 1024,
      desktop: 1280,
      wide: 1440,
    },
  },
  typography: {
    fontFamily: "Inter",
  },
} as const;
