export const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

export const formatDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value).slice(0, 10);
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export function exportExpensesToCsv(rows, filename = "drivenow-expenses.csv") {
  const headers = [
    "Expense ID",
    "Date",
    "Title",
    "Category",
    "Subcategory",
    "Vehicle",
    "Driver",
    "Vendor",
    "Branch",
    "Amount",
    "Tax",
    "Total Amount",
    "Paid Amount",
    "Payment Method",
    "Payment Status",
    "Approval Status",
  ];

  const escapeCsv = (val) => {
    const str = String(val ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.expense_code,
        String(r.expense_date || "").slice(0, 10),
        r.title,
        r.category_name || "",
        r.subcategory_name || "",
        r.vehicle_name || "",
        r.driver_name || "",
        r.vendor_name || "",
        r.branch || "",
        Number(r.amount || 0).toFixed(2),
        Number(r.tax_amount || 0).toFixed(2),
        Number(r.total_amount || 0).toFixed(2),
        Number(r.paid_amount || 0).toFixed(2),
        r.payment_method || "",
        r.payment_status || "",
        r.approval_status || "",
      ]
        .map(escapeCsv)
        .join(","),
    ),
  ];

  const blob = new Blob([`\uFEFF${lines.join("\n")}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportExpensesToExcel(rows, filename = "drivenow-expenses.xls") {
  const tableRows = rows
    .map(
      (r) => `<tr>
        <td>${r.expense_code || ""}</td>
        <td>${String(r.expense_date || "").slice(0, 10)}</td>
        <td>${r.title || ""}</td>
        <td>${r.category_name || ""}</td>
        <td>${r.vehicle_name || ""}</td>
        <td>${r.driver_name || ""}</td>
        <td>${r.vendor_name || ""}</td>
        <td>${Number(r.total_amount || 0).toFixed(2)}</td>
        <td>${r.payment_method || ""}</td>
        <td>${r.payment_status || ""}</td>
        <td>${r.approval_status || ""}</td>
      </tr>`,
    )
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8" /></head><body>
    <table border="1">
      <thead>
        <tr>
          <th>Expense ID</th><th>Date</th><th>Title</th><th>Category</th>
          <th>Vehicle</th><th>Driver</th><th>Vendor</th><th>Total (INR)</th>
          <th>Payment Method</th><th>Payment Status</th><th>Approval</th>
        </tr>
      </thead>
      <tbody>${tableRows}</tbody>
    </table>
  </body></html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportExpensesToPdf(rows, reportTitle = "DriveNow Expense Report") {
  const printWindow = window.open("", "", "width=1100,height=750");
  if (!printWindow) return;

  const totalSum = rows.reduce((sum, r) => sum + Number(r.total_amount || 0), 0);

  const tableRows = rows
    .map(
      (r) => `<tr>
        <td>${r.expense_code || ""}</td>
        <td>${formatDate(r.expense_date)}</td>
        <td>${r.title || ""}</td>
        <td>${r.category_name || "—"}</td>
        <td>${r.vehicle_name || "—"}</td>
        <td>${r.driver_name || "—"}</td>
        <td>${formatMoney(r.total_amount)}</td>
        <td>${r.payment_status || ""}</td>
        <td>${r.approval_status || ""}</td>
      </tr>`,
    )
    .join("");

  printWindow.document.write(
    `<!doctype html><html><head><title>${reportTitle}</title>
    <style>
      body{font-family:Arial,sans-serif;padding:28px;color:#0f172a}
      h1{color:#004D40;margin:0 0 6px}
      p{color:#64748b;margin:0 0 18px;font-size:13px}
      table{width:100%;border-collapse:collapse}
      th,td{border:1px solid #e2e8f0;padding:8px 10px;text-align:left;font-size:12px}
      th{background:#002F28;color:#F5C45E;text-transform:uppercase;font-size:11px}
      tr:nth-child(even){background:#f8faf9}
    </style></head><body>
      <h1>${reportTitle}</h1>
      <p>${rows.length} record(s) · Combined Total: ${formatMoney(totalSum)}</p>
      <table>
        <thead>
          <tr><th>ID</th><th>Date</th><th>Title</th><th>Category</th><th>Vehicle</th><th>Driver</th><th>Total</th><th>Payment</th><th>Approval</th></tr>
        </thead>
        <tbody>${tableRows || '<tr><td colspan="9">No records</td></tr>'}</tbody>
      </table>
    </body></html>`,
  );
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 250);
}
