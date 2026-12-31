// Plain-language explanations shown behind the small (i) icons across the admin.
// Keep them short, simple and free of accounting jargon.

export type Term = { title: string; body: string };

export const GLOSSARY = {
  // ---- Dashboard summary cards (these add up every party, advances included) ----
  clientReceivableNet: {
    title: "Client Receivable",
    body:
      "Money clients still have to pay you. It is all work billed to clients minus all payments received from them. If some clients paid you in advance (more than they were billed), that extra is taken off here, so this can be lower than “To collect” in Receivables.",
  },
  vendorPayableNet: {
    title: "Vendor Payable",
    body:
      "Money you still owe your vendors (material suppliers). It is all their bills minus everything you have paid them. Any advance you paid a vendor is taken off.",
  },
  labourDueNet: {
    title: "Labour Due",
    body:
      "Money you still owe your workers. It is the value of their work minus everything you have paid them. Any advance you paid a worker is taken off.",
  },
  netPosition: {
    title: "Net Position",
    body:
      "Client Receivable − Vendor Payable − Labour Due. Positive means more money is coming to you than you owe others. Negative means you owe more than you are owed. This is not the cash in your bank.",
  },
  totalFyReceived: {
    title: "Total FY Received",
    body:
      "All payments actually received from clients in this financial year (FY = 1 April to 31 March), plus any other income. Refunds given back are subtracted. This is money received, not the value of work billed.",
  },
  totalVendorPaid: {
    title: "Total Vendor Paid",
    body:
      "All payments you made to vendors in this financial year (1 April to 31 March). Refunds vendors gave back are subtracted.",
  },
  totalLabourPaid: {
    title: "Total Labour Paid",
    body:
      "All payments you made to workers in this financial year (1 April to 31 March). Money workers returned is subtracted.",
  },
  otherExpenses: {
    title: "Other Expenses",
    body:
      "Daily spending in this financial year (1 April to 31 March) that is not paid to a vendor or worker: petrol, tea, rent, tools and so on.",
  },
  activeAccounts: {
    title: "Active Accounts",
    body: "How many clients, workers and vendors are saved in the app.",
  },

  // ---- Reports page tiles (only parties with something pending are counted) ----
  clientReceivableGross: {
    title: "Client Receivable",
    body:
      "Money clients still have to pay you, added up only for clients who owe something. Advances paid by other clients are not subtracted, so this matches “To collect” in Receivables.",
  },
  vendorPayableGross: {
    title: "Vendor Payable",
    body:
      "Money you still owe vendors (material suppliers), added up only for vendors you owe. Advances paid to other vendors are not subtracted.",
  },
  labourDueGross: {
    title: "Labour Due",
    body:
      "Money you still owe workers, added up only for workers you owe. Advances paid to other workers are not subtracted.",
  },

  // ---- Receivables / ageing ----
  toCollect: {
    title: "To collect",
    body:
      "The total that clients with pending dues still have to pay you. Clients who paid in advance are left out instead of being subtracted.",
  },
  receivables: {
    title: "Receivables",
    body:
      "Who owes you money and for how long. When a client pays, the money first clears their oldest bill, then the next one.",
  },
  ageing: {
    title: "Age groups",
    body:
      "How long unpaid money has been waiting. Each unpaid bill is counted from its own date, so one client’s dues can be split across several groups.",
  },
  b0: {
    title: "0–30 days",
    body: "Unpaid bills from the last month. Usually not late yet.",
  },
  b30: {
    title: "31–60 days",
    body: "Bills unpaid for over a month. A friendly reminder is a good idea.",
  },
  b60: {
    title: "61–90 days",
    body: "Bills unpaid for 2–3 months. Time to follow up firmly.",
  },
  b90: {
    title: "90+ days",
    body: "Bills unpaid for more than 3 months. Highest risk of never being paid.",
  },
  outstanding: {
    title: "Outstanding",
    body: "What this client still owes you right now: billed work minus payments.",
  },
  oldestBill: {
    title: "Oldest bill",
    body: "How many days old this client’s oldest unpaid bill is.",
  },
  lastPayment: {
    title: "Last payment",
    body: "Date of the most recent payment from this client. Refunds are not counted.",
  },

  // ---- Monthly / day-wise performance ----
  performance: {
    title: "Performance",
    body:
      "Money in and money out, month by month for this financial year. Tap a month to see it day by day, or tap an amount to see the payments behind it.",
  },
  revenue: {
    title: "Revenue",
    body:
      "Payments received from clients in that period (refunds subtracted), plus any other income. It is money that came in, not the value of work done.",
  },
  labourFlow: {
    title: "Labour",
    body: "Payments made to workers in that period.",
  },
  vendorFlow: {
    title: "Vendor",
    body: "Payments made to vendors in that period.",
  },
  expensesFlow: {
    title: "Expenses",
    body: "Other daily spending in that period, such as petrol, tea and rent. Payments to workers and vendors are in their own columns.",
  },
  net: {
    title: "Net",
    body:
      "Revenue − Labour − Vendor − Expenses: money in minus money out. Green means more came in than went out; red means more went out.",
  },

  // ---- Ledgers ----
  ledgerBalance: {
    title: "Balance",
    body: "What is still pending with this person: the value of their work or bills minus the payments made.",
  },
} satisfies Record<string, Term>;

export type GlossaryKey = keyof typeof GLOSSARY;

