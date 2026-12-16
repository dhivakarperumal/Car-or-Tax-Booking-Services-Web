const { normalizeCodeSettings } = require("./codeSettings");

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

async function getCodeSettings(executor) {
  const [rows] = await executor.query("SELECT settings FROM code_settings WHERE id = 1");
  if (!rows[0]) throw new Error("Code settings have not been initialized.");

  const stored = typeof rows[0].settings === "string"
    ? JSON.parse(rows[0].settings)
    : rows[0].settings;
  const { settings, error } = normalizeCodeSettings(stored);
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

async function allocateRecordCode(executor, codeType) {
  if (!CODE_TYPE_KEYS.has(codeType)) throw new Error(`Unknown record code type: ${codeType}`);
  const settings = await getCodeSettings(executor);
  await executor.execute(
    "INSERT IGNORE INTO code_sequences (code_type, last_value) VALUES (?, 0)",
    [codeType],
  );

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await executor.execute(
      "UPDATE code_sequences SET last_value = LAST_INSERT_ID(last_value + 1) WHERE code_type = ?",
      [codeType],
    );
    const [[row]] = await executor.query("SELECT LAST_INSERT_ID() AS sequence");
    const code = formatCode(settings, codeType, Number(row.sequence));
    try {
      await executor.execute(
        "INSERT INTO generated_codes (code_type, code_value) VALUES (?, ?)",
        [codeType, code],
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

module.exports = { generateRecordCode, previewRecordCode };
