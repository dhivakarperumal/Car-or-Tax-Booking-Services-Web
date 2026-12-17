const CODE_TYPES = [
  { key: "vehicle", prefix: "VH" },
  { key: "booking", prefix: "BK" },
  { key: "customer", prefix: "CU" },
  { key: "category", prefix: "CA" },
  { key: "driver", prefix: "DR" },
  { key: "expense", prefix: "EX" },
  { key: "banner", prefix: "BAR" },
  { key: "video", prefix: "VID" },
  { key: "review", prefix: "REV" },
];

const SUPERADMIN_CODE_TYPES = [
  { key: "agency", prefix: "AG" },
  { key: "subscriptionPlan", prefix: "PLAN" },
  { key: "payment", prefix: "PAY" },
];

const LEGACY_KEYS = {
  vehicle: "product",
  booking: "tackOrder",
  customer: "customer",
  category: "category",
  driver: "driver",
  expense: "billing",
};

function createDefaultSettings(codeTypes) {
  return {
    shopPrefix: "CB",
    separator: "-",
    codes: Object.fromEntries(codeTypes.map(({ key, prefix }) => [
      key,
      { prefix, digits: 3 },
    ])),
  };
}

function getDefaultCodeSettings() {
  return createDefaultSettings(CODE_TYPES);
}

function getDefaultSuperAdminCodeSettings() {
  return createDefaultSettings(SUPERADMIN_CODE_TYPES);
}

function getMigratedCodeSettings(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return normalizeCodeSettings(getDefaultCodeSettings());
  }

  const defaults = getDefaultCodeSettings();
  const legacyCodes = value.codes && typeof value.codes === "object" ? value.codes : {};
  const codes = Object.fromEntries(CODE_TYPES.map(({ key }) => [
    key,
    legacyCodes[key] || legacyCodes[LEGACY_KEYS[key]] || defaults.codes[key],
  ]));
  return normalizeCodeSettings({
    shopPrefix: value.shopPrefix || defaults.shopPrefix,
    separator: value.separator || defaults.separator,
    codes,
  });
}

function normalizeSettings(value, codeTypes) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { error: "Code settings must be an object." };
  }

  const shopPrefix = typeof value.shopPrefix === "string" ? value.shopPrefix.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{1,10}$/.test(shopPrefix)) {
    return { error: "Shop prefix must contain 1 to 10 letters or numbers." };
  }

  if (!["-", "_", "/"].includes(value.separator)) {
    return { error: "Choose a valid code separator." };
  }

  if (!value.codes || typeof value.codes !== "object" || Array.isArray(value.codes)) {
    return { error: "Code type settings must be an object." };
  }

  const codes = {};
  for (const { key } of codeTypes) {
    const config = value.codes[key];
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      return { error: `Settings for ${key} are required.` };
    }

    const prefix = typeof config.prefix === "string" ? config.prefix.trim().toUpperCase() : "";
    if (!/^[A-Z0-9]{1,12}$/.test(prefix)) {
      return { error: `The ${key} code must contain 1 to 12 letters or numbers.` };
    }

    const digits = Number(config.digits);
    if (!Number.isInteger(digits) || digits < 1 || digits > 8) {
      return { error: `The ${key} number length must be between 1 and 8.` };
    }

    codes[key] = { prefix, digits };
  }

  return {
    settings: {
      shopPrefix,
      separator: value.separator,
      codes,
    },
  };
}

function normalizeCodeSettings(value) {
  return normalizeSettings(value, CODE_TYPES);
}

function normalizeSuperAdminCodeSettings(value) {
  return normalizeSettings(value, SUPERADMIN_CODE_TYPES);
}

module.exports = {
  getDefaultCodeSettings,
  getDefaultSuperAdminCodeSettings,
  getMigratedCodeSettings,
  normalizeCodeSettings,
  normalizeSuperAdminCodeSettings,
};
