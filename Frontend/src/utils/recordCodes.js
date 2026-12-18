export function displayUserScopedCode(value) {
  const code = String(value || "");
  const match = /^(.+[-_/]\d{1,8})-[A-F0-9]{12}$/i.exec(code);
  return match ? match[1] : code;
}
