export interface Config {
  /** NUS NextBus gateway (https://github.com/EdwardZehuaZhang/nus-nextbus-redesign-be). */
  gatewayUrl: string;
  /** Public JSON feeds on nussu.net. */
  nussuUrl: string;
  nusmodsApi: string;
  /** NUSMods venue locations (MIT licensed data in the nusmods repository). */
  nusmodsVenuesUrl: string;
  siteUrl: string;
  /** Requests per minute per client IP. */
  rateLimitPerMinute: number;
}

export const defaultConfig: Config = {
  gatewayUrl: "https://nus-nextbus-redesign-be.onrender.com",
  nussuUrl: "https://nussu.net",
  nusmodsApi: "https://api.nusmods.com/v2",
  nusmodsVenuesUrl: "https://raw.githubusercontent.com/nusmodifications/nusmods/master/website/src/data/venues.json",
  siteUrl: "https://www.nusmaps.com",
  rateLimitPerMinute: 60,
};

export const VERSION = "0.1.0";
export const USER_AGENT = `nus-mcp/${VERSION} (+https://www.nusmaps.com/developers)`;
