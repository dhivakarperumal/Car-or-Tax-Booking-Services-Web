const {
  normalizeCodeSettings,
  normalizeSuperAdminCodeSettings,
} = require("./codeSettings");

const CODE_TYPE_KEYS = new Set([
  "vehicle",
  "booking",
  "customer",
  "category",
  "driver",
  "expense",
  "banner",
  "video",
  "review",
]);

const SUPERADMIN_SEQUENCE_TYPES = Object.freeze({
  agency: "sa_agency",
  subscriptionPlan: "sa_subscription_plan",
  payment: "sa_payment",
});

function formatCode(settings, codeType, sequence) {
  const config = settings.codes[codeType];
  if (sequence > (10 ** config.digits) - 1) {
    throw new Error(`The ${codeType} code sequence is full. Increase its configured number length.`);
  }
  return [
    settings.shopPrefix,
    config.prefix,
    String(sequence).padStart(config.digits, "0"),
  ].join(settings.separator);
}

async function getCodeSettings(executor, settingsId = 1) {
  const [rows] = await executor.execute("SELECT settings FROM code_settings WHERE id = ?", [settingsId]);
  if (!rows[0]) throw new Error("Code settings have not been initialized.");

  const stored = typeof rows[0].settings === "string"
    ? JSON.parse(rows[0].settings)
    : rows[0].settings;
  const normalize = settingsId === 2 ? normalizeSuperAdminCodeSettings : normalizeCodeSettings;
  const { settings, error } = normalize(stored);
  if (error) throw new Error(`Stored code settings are invalid: ${error}`);
  return settings;
}

async function previewRecordCode(pool, codeType) {
  if (!CODE_TYPE_KEYS.has(codeType)) throw new Error(`Unknown record code type: ${codeType}`);
  const [settings, sequenceRows] = await Promise.all([
    getCodeSettings(pool),
    pool.execute("SELECT last_value FROM code_sequences WHERE code_type = ?", [codeType]),
  ]);
  const sequence = Number(sequenceRows[0][0]?.last_value || 0) + 1;
  return formatCode(settings, codeType, sequence);
}

async function allocateRecordCode(executor, codeType, settingsId = 1) {
  const sequenceType = settingsId === 2 ? SUPERADMIN_SEQUENCE_TYPES[codeType] : codeType;
  const validTypes = settingsId === 2
    ? Object.hasOwn(SUPERADMIN_SEQUENCE_TYPES, codeType)
    : CODE_TYPE_KEYS.has(codeType);
  if (!validTypes) throw new Error(`Unknown record code type: ${codeType}`);
  const settings = await getCodeSettings(executor, settingsId);
  await executor.execute(
    "INSERT IGNORE INTO code_sequences (code_type, last_value) VALUES (?, 0)",
    [sequenceType],
  );

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await executor.execute(
      "UPDATE code_sequences SET last_value = LAST_INSERT_ID(last_value + 1) WHERE code_type = ?",
      [sequenceType],
    );
    const [[row]] = await executor.query("SELECT LAST_INSERT_ID() AS sequence");
    const code = formatCode(settings, codeType, Number(row.sequence));
    try {
      await executor.execute(
        "INSERT INTO generated_codes (code_type, code_value) VALUES (?, ?)",
        [sequenceType, code],
      );
      return code;
    } catch (error) {
      if (error.code !== "ER_DUP_ENTRY") throw error;
    }
  }

  throw new Error(`Could not allocate a unique ${codeType} code after 20 attempts.`);
}

async function generateRecordCode(poolOrConnection, codeType) {
  if (typeof poolOrConnection.getConnection !== "function") {
    return allocateRecordCode(poolOrConnection, codeType);
  }

  const connection = await poolOrConnection.getConnection();
  try {
    return await allocateRecordCode(connection, codeType);
  } finally {
    connection.release();
  }
}

async function generateSuperAdminRecordCode(poolOrConnection, codeType) {
  if (!Object.hasOwn(SUPERADMIN_SEQUENCE_TYPES, codeType)) {
    throw new Error(`Unknown Super Admin record code type: ${codeType}`);
  }
  if (typeof poolOrConnection.getConnection !== "function") {
    return allocateRecordCode(poolOrConnection, codeType, 2);
  }

  const connection = await poolOrConnection.getConnection();
  try {
    return await allocateRecordCode(connection, codeType, 2);
  } finally {
    connection.release();
  }
}

module.exports = {
  generateRecordCode,
  generateSuperAdminRecordCode,
  previewRecordCode,
  SUPERADMIN_SEQUENCE_TYPES,
};
