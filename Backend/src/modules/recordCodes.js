const crypto = require("node:crypto");
const {
  normalizeCodeSettings,
  normalizeSuperAdminCodeSettings,
} = require("./codeSettings");
const { getAuditUserId } = require("./auditContext");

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
const USER_SCOPED_CODE_TYPES = new Set(["category", "vehicle"]);
const USER_CATEGORY_CODE_PREFIX = "CA-CB";
const USER_CATEGORY_CODE_DIGITS = 3;
const USER_CATEGORY_CODE_MAX = (10 ** USER_CATEGORY_CODE_DIGITS) - 1;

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
  if (settingsId === 1) {
    const userId = getAuditUserId();
    if (userId) {
      const [userRows] = await executor.execute(
        "SELECT settings FROM code_settings_user WHERE user_id = ? LIMIT 1",
        [userId],
      );
      if (userRows[0]) {
        const stored = typeof userRows[0].settings === "string"
          ? JSON.parse(userRows[0].settings)
          : userRows[0].settings;
        const { settings, error } = normalizeCodeSettings(stored);
        if (error) throw new Error(`Stored code settings are invalid: ${error}`);
        return settings;
      }
    }
  }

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

function getUserScopedCodeScope(codeType, userId) {
  if (!USER_SCOPED_CODE_TYPES.has(codeType)) {
    throw new Error(`Unknown user-scoped record code type: ${codeType}`);
  }
  const normalizedUserId = typeof userId === "string" ? userId.trim() : "";
  if (!normalizedUserId) throw new Error("A user ID is required to generate this record code.");

  const userCode = crypto
    .createHash("sha256")
    .update(normalizedUserId)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
  return {
    sequenceType: `${codeType}_${userCode}`,
    userCode,
  };
}

function getUserScopedCodeMaximum(settings, codeType) {
  return codeType === "category"
    ? USER_CATEGORY_CODE_MAX
    : (10 ** settings.codes[codeType].digits) - 1;
}

function formatUserScopedCode(settings, codeType, sequence, userCode) {
  let baseCode;
  if (codeType === "category") {
    if (sequence > USER_CATEGORY_CODE_MAX) {
      throw new Error("Your category code sequence is full. Contact an administrator to increase its number length.");
    }
    baseCode = `${USER_CATEGORY_CODE_PREFIX}-${String(sequence).padStart(USER_CATEGORY_CODE_DIGITS, "0")}`;
  } else {
    baseCode = formatCode(settings, codeType, sequence);
  }
  return `${baseCode}-${userCode}`;
}

async function userScopedCodeExists(executor, codeType, codeValue) {
  const sequenceTypePrefix = `${codeType}_`;
  const [generatedRows] = await executor.execute(
    `SELECT 1 AS code_exists FROM generated_codes
     WHERE code_value = ? AND (code_type = ? OR LEFT(code_type, ?) = ?)
     LIMIT 1`,
    [codeValue, codeType, sequenceTypePrefix.length, sequenceTypePrefix],
  );
  if (generatedRows[0]) return true;

  const existingRows = codeType === "category"
    ? await executor.execute(
      "SELECT 1 AS code_exists FROM categories WHERE catId = ? LIMIT 1",
      [codeValue],
    )
    : await executor.execute(
      "SELECT 1 AS code_exists FROM vehicles WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.vehicle_code')) = ? LIMIT 1",
      [codeValue],
    );
  return Boolean(existingRows[0][0]);
}

async function previewUserScopedCode(executor, codeType, userId) {
  const { sequenceType, userCode } = getUserScopedCodeScope(codeType, userId);
  const settings = await getCodeSettings(executor);
  const [rows] = await executor.execute("SELECT last_value FROM code_sequences WHERE code_type = ?", [sequenceType]);
  const firstSequence = Number(rows[0]?.last_value || 0) + 1;
  const maximum = getUserScopedCodeMaximum(settings, codeType);

  for (let sequence = firstSequence; sequence <= maximum; sequence += 1) {
    const code = formatUserScopedCode(settings, codeType, sequence, userCode);
    if (!await userScopedCodeExists(executor, codeType, code)) return code;
  }

  throw new Error(`Your ${codeType} code sequence is full. Increase its configured number length.`);
}

async function allocateUserScopedCode(executor, codeType, userId) {
  const { sequenceType, userCode } = getUserScopedCodeScope(codeType, userId);
  const settings = await getCodeSettings(executor);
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
    const code = formatUserScopedCode(settings, codeType, Number(row.sequence), userCode);
    if (await userScopedCodeExists(executor, codeType, code)) continue;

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

async function generateUserScopedCode(poolOrConnection, codeType, userId) {
  if (typeof poolOrConnection.getConnection !== "function") {
    return allocateUserScopedCode(poolOrConnection, codeType, userId);
  }

  const connection = await poolOrConnection.getConnection();
  try {
    return await allocateUserScopedCode(connection, codeType, userId);
  } finally {
    connection.release();
  }
}

function previewUserCategoryCode(executor, userId) {
  return previewUserScopedCode(executor, "category", userId);
}

function generateUserCategoryCode(poolOrConnection, userId) {
  return generateUserScopedCode(poolOrConnection, "category", userId);
}

function generateUserVehicleCode(poolOrConnection, userId) {
  return generateUserScopedCode(poolOrConnection, "vehicle", userId);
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
  generateUserCategoryCode,
  generateUserVehicleCode,
  generateSuperAdminRecordCode,
  previewRecordCode,
  previewUserCategoryCode,
  SUPERADMIN_SEQUENCE_TYPES,
};
