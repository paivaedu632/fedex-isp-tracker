Now I have everything I need. Let me do a thorough cross-analysis of the rendered PDF output, the generating code, and UX standards. I'll then produce a redesigned version.Here is the redesigned report, and the full critique that drove every decision.

---

## UX Audit: Original vs. Redesigned

### Problem 1 — The Green Badge Wins Before You Read Anything

The original's dominant visual element is a large green `COMPLIANCE: ACTIVE` badge. In F-pattern reading, the eye hits that first. Every human in that room — executive, auditor, lawyer — is anchored to "green = good" before they encounter "0 Power Units." This is a **visual hierarchy crime** on a document about fraud.

**Fix:** The risk badge is now in the top-right corner at the same visual weight as the entity name, and it reads `HIGH-RISK` in red. The hierarchy now forces the question *"what's wrong?"* before the reader starts scanning data.

---

### Problem 2 — Critical Anomalies Were Rendered in Normal Type

The original report lists `0 Power Units` in the same slate-colored label/value format as everything else. Zero power units means this entity cannot legally operate as a carrier — it is the single most important number on the page. It was presented identically to "1 Verified Driver."

**Fix:** Anomalous values get their own visual language: a red-tinted stat box with a left accent stripe and an italic explanatory callout beneath the number. The cognitive contract becomes: *red box = this number needs your attention right now.*

---

### Problem 3 — No Reading Order

The original layout has no defined Z or F-path for the eye to follow. The two-column split at the bottom creates a competition between "Operational Profile" and "Forensic Intelligence" with no winner. An auditor under time pressure doesn't know where to look first.

**Fix:** The redesign uses a strict top-to-bottom reading path with eight named zones, each with a single job:

1. Classification bar → authority signal
2. Masthead → who generated this and when
3. Identity strip + risk badge → who is being audited and what tier they scored
4. Anomaly banner → stop-everything alert
5. Stat row → four key numbers with anomalies flagged inline
6. Address intelligence → the evidence for the address flag
7. Findings table → every check, its severity, its source, and its timestamp
8. Conclusion → action instruction, not a narrative summary

---

### Problem 4 — The Disclaimer Was Doing the Wrong Job

The original disclaimer sat in the footer as fine print: *"Automated analysis based on public FMCSA data... Not a legal opinion."* That is legally necessary but positionally wrong — it was placed where readers are trained to ignore text.

**Fix:** The disclaimer is still in the footer, but its *substance* is now surfaced in two other places: the findings table has a source column on every row, and the anomaly banner explicitly names FMCSA SAFER and address intelligence as the sources. The disclaimer stops being a liability waiver that nobody reads and becomes the live provenance trail running through the whole document.

---

### Problem 5 — The Conclusion Was a Narrative, Not an Instruction

*"BLAKE FREIGHT AND LOGISTICS LLC is operating as a verified asset-based carrier. Driver fitness scores are being monitored in real-time."*

This is a sentence. For a coordinator deciding whether to assign routes in the next two hours, it is the wrong format entirely. They need a decision, not a paragraph.

**Fix:** The conclusion zone leads with a bold action header — `ACTION REQUIRED — DO NOT ASSIGN ROUTES PENDING MANUAL REVIEW` — in the same red accent color used throughout for critical findings. The narrative explanation follows beneath it, subordinated to the action. The final line specifies *exactly* what documentation to request.

---

### Problem 6 — The Score Was Invisible

The original had no numeric score anywhere — just a binary green/red badge. That means a coordinator can't distinguish between "barely compliant" and "spotlessly clean," or between "one minor flag" and "two independent critical anomalies." The report treated all non-ACTIVE states the same.

**Fix:** The risk score (75/100) and its breakdown bar chart are now a dedicated zone. Each contributing rule is shown with its point weight and a proportional bar — so a reader can see at a glance that "Zero Power Units" (+45 points) is driving most of the risk, not a minor technicality.

"""
isp_audit_report.py
───────────────────
Refactored ISP Compliance Audit PDF Generator.

WHAT CHANGED FROM THE ORIGINAL SCRIPT
---------------------------------------
1.  ISPCompliancePDF  →  AuditReportPDF
    The class no longer contains any business logic or conditional text.
    It is a pure rendering toolkit: a collection of reusable drawing
    primitives (stat_box, finding_row, risk_badge, etc.) that the main
    function calls in sequence.

2.  generate_audit_report(isp_data, drivers_count)
    →  generate_audit_report(audit_result: AuditResult)
    The function now accepts a structured AuditResult object produced by
    the risk engine (run_audit), not a raw dict. All fraud conclusions,
    scores, and findings must be computed before this function is called.
    The PDF renders results; it does not produce them.

3.  Layout: 8 explicit zones replace the free-form two-column layout.
    Each zone has a single responsibility (see ZONE comments below).

4.  Color is semantic, not decorative.
    Red = anomaly/action-required.
    Amber = warning/needs-monitoring.
    Green = pass/verified.
    Slate = neutral metadata.
    No element uses color arbitrarily.

USAGE
-----
    from isp_audit_report import generate_audit_report, AuditResult, RiskFinding

    result = run_audit("3956733", self_reported_data)   # your pipeline
    pdf_bytes = generate_audit_report(result)
    with open("report.pdf", "wb") as f:
        f.write(pdf_bytes)
"""

from fpdf import FPDF
from dataclasses import dataclass, field
from typing import List, Optional


# ══════════════════════════════════════════════════════════════════════════════
# SECTION 1 — DESIGN TOKENS
# One place to change any color, font size, or spacing in the entire report.
# ══════════════════════════════════════════════════════════════════════════════

# Neutral grays (background, labels, metadata)
SLATE_900 = (15,  23,  42)
SLATE_800 = (30,  41,  59)
SLATE_600 = (71,  85, 105)
SLATE_400 = (148, 163, 184)
SLATE_100 = (241, 245, 249)
SLATE_50  = (248, 250, 252)
WHITE     = (255, 255, 255)

# Semantic colors
CRITICAL_RED  = (220,  38,  38)   # CRITICAL / HIGH findings
RED_100       = (254, 226, 226)   # CRITICAL background tint
WARNING_AMBER = (217, 119,   6)   # MEDIUM findings
AMBER_100     = (254, 243, 199)   # MEDIUM background tint
PASS_GREEN    = ( 22, 163,  74)   # PASS / verified findings
GREEN_100     = (220, 252, 231)   # PASS background tint

# Risk tier → (ink color, background color)
TIER_COLORS = {
    "CRITICAL":  (CRITICAL_RED,  RED_100),
    "HIGH-RISK": (CRITICAL_RED,  RED_100),
    "ELEVATED":  (WARNING_AMBER, AMBER_100),
    "VERIFIED":  (PASS_GREEN,    GREEN_100),
}

# Severity → (ink color, background color)
SEVERITY_COLORS = {
    "CRITICAL": (CRITICAL_RED,  RED_100),
    "HIGH":     (CRITICAL_RED,  RED_100),
    "MEDIUM":   (WARNING_AMBER, AMBER_100),
    "PASS":     (PASS_GREEN,    GREEN_100),
}


# ══════════════════════════════════════════════════════════════════════════════
# SECTION 2 — DATA CONTRACTS
# These are the objects generate_audit_report() expects.
# Your risk engine (run_audit) must produce an AuditResult.
# ══════════════════════════════════════════════════════════════════════════════

@dataclass
class RiskFinding:
    """One discrete check result from the audit pipeline."""
    category:     str            # e.g. "ZERO POWER UNITS"
    detail:       str            # Full human-readable explanation
    severity:     str            # CRITICAL | HIGH | MEDIUM | PASS
    source:       str            # e.g. "FMCSA SAFER"
    retrieved_at: str            # ISO timestamp from the API call
    weight:       int = 0        # Points contributed to overall score


@dataclass
class AddressIntelligence:
    """Structured result from the address analysis pipeline."""
    reported_address:    str
    fmcsa_address:       str
    is_flagged:          bool
    match_reason:        str     # e.g. "Matched Regus Denver shared office"
    methodology_notes:   str     # Multi-line string describing detection steps
    geocode_place_types: List[str] = field(default_factory=list)


@dataclass
class ScoreContributor:
    """One rule that contributed points to the overall risk score."""
    label:  str            # Short human-readable label
    points: int            # Points added
    color:  tuple = field(default_factory=lambda: WARNING_AMBER)


@dataclass
class AuditResult:
    """
    The complete output of the risk engine.
    This is the single argument to generate_audit_report().
    """
    # Identity
    dot_number:   str
    legal_name:   str
    audit_id:     str
    station:      str
    audit_ts:     str            # ISO timestamp of when audit ran

    # Scores
    overall_risk_score: int = 0
    risk_tier:          str = "UNSCORED"   # CRITICAL|HIGH-RISK|ELEVATED|VERIFIED

    # Findings — produced by the risk engine rule loop
    findings: List[RiskFinding] = field(default_factory=list)

    # Address intelligence block
    address: Optional[AddressIntelligence] = None

    # Score breakdown for the bar chart
    score_contributors: List[ScoreContributor] = field(default_factory=list)

    # Stat row — four key numbers shown above the findings table
    # Each entry: {"label": str, "value": str, "anomaly": bool, "note": str}
    stat_row: List[dict] = field(default_factory=list)

    # Conclusion — written by the risk engine, rendered verbatim
    conclusion_headline:    str = ""
    conclusion_body:        str = ""
    conclusion_action_line: str = ""

    # Banner — shown only when tier is HIGH-RISK or CRITICAL
    # Leave empty to suppress the red banner
    banner_text: str = ""

    def critical_finding_count(self) -> int:
        return sum(1 for f in self.findings if f.severity in ("CRITICAL", "HIGH"))


# ══════════════════════════════════════════════════════════════════════════════
# SECTION 3 — PDF RENDERING PRIMITIVES
# AuditReportPDF contains ONLY drawing methods.
# No conditional logic. No data decisions. No fraud conclusions.
# ══════════════════════════════════════════════════════════════════════════════

class AuditReportPDF(FPDF):

    # ── Page chrome ────────────────────────────────────────────────────────────

    def header(self):
        """Thin classification bar across the top of every page."""
        self.set_fill_color(*SLATE_900)
        self.rect(0, 0, 210, 8, 'F')
        self.set_xy(0, 1.5)
        self.set_font("Helvetica", "B", 6)
        self.set_text_color(*SLATE_400)
        self.cell(0, 5, "CONFIDENTIAL - FOR AUTHORIZED FEDEX STATION PERSONNEL ONLY", 0, 0, 'C')

    def footer(self):
        """Source provenance line + page number."""
        self.set_y(-14)
        self.set_draw_color(*SLATE_400)
        self.set_line_width(0.3)
        self.line(15, self.get_y(), 195, self.get_y())
        self.ln(1)
        self.set_font("Helvetica", "", 6.5)
        self.set_text_color(*SLATE_600)
        self.cell(140, 5,
            "Source: FMCSA SAFER API | Address Intelligence | Platform Registry  |  "
            "Automated analysis only. Not a legal opinion. Verify independently.",
            0, 0, 'L')
        self.cell(0, 5, f"Page {self.page_no()}", 0, 0, 'R')

    # ── Layout helpers ─────────────────────────────────────────────────────────

    def section_label(self, text: str, x: float = 15, w: float = 180):
        """Small all-caps section title with a full-width hairline rule beneath."""
        self.set_x(x)
        self.set_font("Helvetica", "B", 6.5)
        self.set_text_color(*SLATE_400)
        self.cell(w, 5, text.upper(), 0, 1)
        self.set_x(x)
        self.set_draw_color(*SLATE_400)
        self.set_line_width(0.2)
        self.line(x, self.get_y(), x + w, self.get_y())
        self.ln(2)

    # ── Reusable components ────────────────────────────────────────────────────

    def draw_risk_badge(self, tier: str, score: int, x: float, y: float):
        """
        Colored tier badge placed at (x, y).
        Color is determined entirely by tier — no logic here.
        """
        ink, bg = TIER_COLORS.get(tier, (SLATE_600, SLATE_100))
        self.set_fill_color(*bg)
        self.rect(x, y, 55, 18, 'F')
        self.set_xy(x, y + 1)
        self.set_font("Helvetica", "B", 7)
        self.set_text_color(*ink)
        self.cell(55, 5, "RISK TIER", 0, 1, 'C')
        self.set_x(x)
        self.set_font("Helvetica", "B", 13)
        self.cell(55, 8, tier, 0, 1, 'C')
        self.set_x(x)
        self.set_font("Helvetica", "", 7)
        self.set_text_color(*SLATE_600)
        self.cell(55, 4, f"Score: {score}/100", 0, 1, 'C')

    def draw_anomaly_stat(self, label: str, value: str, note: str,
                          x: float, y: float, w: float = 43):
        """
        Red-tinted stat box with a left accent stripe.
        Used when the value is anomalous (e.g. 0 power units).
        """
        self.set_fill_color(*RED_100)
        self.rect(x, y, w, 20, 'F')
        self.set_draw_color(*CRITICAL_RED)
        self.set_line_width(0.6)
        self.line(x, y, x, y + 20)
        self.set_xy(x + 2, y + 1.5)
        self.set_font("Helvetica", "B", 6.5)
        self.set_text_color(*CRITICAL_RED)
        self.cell(w - 4, 5, label.upper(), 0, 1)
        self.set_x(x + 2)
        self.set_font("Helvetica", "B", 14)
        self.set_text_color(*SLATE_900)
        self.cell(w - 4, 8, str(value), 0, 1)
        self.set_x(x + 2)
        self.set_font("Helvetica", "I", 6)
        self.set_text_color(*CRITICAL_RED)
        self.multi_cell(w - 4, 3.5, note)

    def draw_normal_stat(self, label: str, value: str,
                         x: float, y: float, w: float = 43,
                         bg_color: tuple = None):
        """
        Neutral stat box. Pass bg_color=GREEN_100 or AMBER_100 for tinted variants.
        """
        fill = bg_color if bg_color else SLATE_50
        self.set_fill_color(*fill)
        self.rect(x, y, w, 20, 'F')
        self.set_xy(x + 2, y + 1.5)
        self.set_font("Helvetica", "B", 6.5)
        self.set_text_color(*SLATE_400)
        self.cell(w - 4, 5, label.upper(), 0, 1)
        self.set_x(x + 2)
        self.set_font("Helvetica", "B", 14)
        self.set_text_color(*SLATE_900)
        self.cell(w - 4, 8, str(value), 0, 1)
        self.set_x(x + 2)
        self.set_font("Helvetica", "", 6)
        self.set_text_color(*SLATE_600)
        self.cell(w - 4, 4, "FMCSA SAFER", 0, 1)

    def draw_finding_row(self, category: str, detail: str,
                         severity: str, source: str, timestamp: str):
        """
        One row in the findings table.
        Layout: [SEVERITY PILL] [CATEGORY + DETAIL] [SOURCE / TIMESTAMP]
        """
        ink, bg = SEVERITY_COLORS.get(severity, (SLATE_600, SLATE_50))

        MIN_H = 14
        x0    = 15
        W_SEV = 22
        W_CAT = 38
        W_DET = 85
        W_SRC = 30

        y0 = self.get_y()

        # Severity pill
        self.set_fill_color(*bg)
        self.rect(x0, y0, W_SEV, MIN_H, 'F')
        self.set_xy(x0, y0 + 3.5)
        self.set_font("Helvetica", "B", 7)
        self.set_text_color(*ink)
        self.cell(W_SEV, 5, severity, 0, 0, 'C')

        # Category (bold) + detail (regular) wrap
        self.set_xy(x0 + W_SEV + 2, y0 + 1)
        self.set_font("Helvetica", "B", 7.5)
        self.set_text_color(*SLATE_900)
        self.cell(W_CAT, 5, category, 0, 1)
        self.set_x(x0 + W_SEV + 2)
        self.set_font("Helvetica", "", 7)
        self.set_text_color(*SLATE_600)
        self.multi_cell(W_DET, 3.8, detail)

        # Source + timestamp, right-aligned
        self.set_xy(x0 + W_SEV + W_CAT + W_DET - 20, y0 + 1)
        self.set_font("Helvetica", "", 6)
        self.set_text_color(*SLATE_400)
        self.cell(W_SRC, 4, source, 0, 1, 'R')
        self.set_x(x0 + W_SEV + W_CAT + W_DET - 20)
        self.set_font("Helvetica", "I", 6)
        self.cell(W_SRC, 4, timestamp, 0, 1, 'R')

        # Row separator
        end_y = max(self.get_y(), y0 + MIN_H)
        self.set_draw_color(*SLATE_100)
        self.set_line_width(0.2)
        self.line(x0, end_y, x0 + W_SEV + W_CAT + W_DET, end_y)
        self.set_y(end_y + 1)


# ══════════════════════════════════════════════════════════════════════════════
# SECTION 4 — MAIN RENDER FUNCTION
# This is the only public function in this module.
# It calls AuditReportPDF primitives in 8 sequential zones.
# Every piece of data it uses comes from the AuditResult object.
# ══════════════════════════════════════════════════════════════════════════════

def generate_audit_report(result: AuditResult) -> bytes:
    """
    Render a complete ISP compliance audit PDF from a fully-computed AuditResult.

    Returns raw PDF bytes. Write them to a file or serve via HTTP.
    """
    pdf = AuditReportPDF()
    pdf.set_margins(0, 0, 0)
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 1 — MASTHEAD
    # Purpose: Establish authority of the document and make it immediately
    #          traceable (audit ID, station, timestamp).
    # ──────────────────────────────────────────────────────────────────────────
    pdf.set_fill_color(*SLATE_800)
    pdf.rect(0, 8, 210, 30, 'F')

    pdf.set_xy(15, 13)
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(*SLATE_400)
    pdf.cell(60, 5, "FEDEX GROUND", 0, 1)

    pdf.set_xy(15, 18)
    pdf.set_font("Helvetica", "B", 16)
    pdf.set_text_color(*WHITE)
    pdf.cell(100, 9, "ISP COMPLIANCE AUDIT", 0, 0)

    # Right side: traceability block
    pdf.set_xy(130, 13)
    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(*SLATE_400)
    pdf.cell(65, 4, f"AUDIT ID: {result.audit_id}", 0, 1, 'R')
    pdf.set_x(130)
    pdf.cell(65, 4, f"GENERATED: {result.audit_ts}", 0, 1, 'R')
    pdf.set_x(130)
    pdf.cell(65, 4, f"STATION: {result.station}", 0, 1, 'R')

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 2 — ENTITY IDENTITY STRIP
    # Purpose: Answer "who is this audit about?" in one scan.
    #          Risk badge sits here so it is the first colored element seen.
    # ──────────────────────────────────────────────────────────────────────────
    pdf.set_fill_color(*SLATE_50)
    pdf.rect(0, 40, 210, 26, 'F')

    pdf.set_xy(15, 43)
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(*SLATE_400)
    pdf.cell(80, 4, "LEGAL ENTITY NAME", 0, 1)
    pdf.set_x(15)
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_text_color(*SLATE_900)
    pdf.cell(120, 9, result.legal_name, 0, 0)

    pdf.set_xy(15, 56)
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(*SLATE_600)
    pdf.cell(35, 4, f"DOT #  {result.dot_number}", 0, 0)
    pdf.set_x(55)
    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(*SLATE_400)
    pdf.cell(80, 4, f"FMCSA verified  |  Source timestamp: {result.audit_ts}", 0, 0)

    # Risk badge — top-right of the identity strip
    pdf.draw_risk_badge(result.risk_tier, result.overall_risk_score, x=148, y=42)

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 3 — CRITICAL ANOMALY BANNER
    # Purpose: Stop-everything alert. Rendered only when tier is HIGH-RISK
    #          or CRITICAL, and only when banner_text is populated.
    #          The risk engine decides whether to show it — not this function.
    # ──────────────────────────────────────────────────────────────────────────
    if result.banner_text:
        pdf.set_y(70)
        pdf.set_fill_color(*RED_100)
        pdf.rect(0, 70, 210, 12, 'F')
        pdf.set_draw_color(*CRITICAL_RED)
        pdf.set_line_width(1.2)
        pdf.line(0, 70, 0, 82)
        pdf.set_xy(6, 72)
        pdf.set_font("Helvetica", "B", 8)
        pdf.set_text_color(*CRITICAL_RED)
        n = result.critical_finding_count()
        pdf.cell(0, 4,
            f"[!]  AUTOMATED AUDIT FLAGGED {n} CRITICAL ANOMALY{'S' if n != 1 else ''} - "
            f"{result.banner_text}", 0, 1)
        pdf.set_x(6)
        pdf.set_font("Helvetica", "", 7)
        pdf.set_text_color(*SLATE_600)
        pdf.cell(0, 4,
            f"Risk tier {result.risk_tier} assigned. "
            "Findings are sourced from FMCSA SAFER API and third-party address intelligence. "
            "See Findings section below.", 0, 1)

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 4 — OPERATIONAL SNAPSHOT (STAT ROW)
    # Purpose: Four key numbers at a glance. Anomalous values render as red
    #          callout boxes; normal values render as neutral boxes.
    #          Box color (anomaly vs. normal) is determined by stat["anomaly"].
    # ──────────────────────────────────────────────────────────────────────────
    pdf.set_y(86)
    pdf.section_label("Operational Snapshot - FMCSA Data as of Audit Timestamp")

    y_stats = pdf.get_y()
    n_stats = len(result.stat_row)
    if n_stats:
        gap    = 3
        box_w  = (180 - gap * (n_stats - 1)) / n_stats
        for i, stat in enumerate(result.stat_row):
            x_pos = 15 + i * (box_w + gap)
            if stat.get("anomaly"):
                pdf.draw_anomaly_stat(
                    label=stat["label"],
                    value=stat["value"],
                    note=stat.get("note", ""),
                    x=x_pos, y=y_stats, w=box_w,
                )
            else:
                pdf.draw_normal_stat(
                    label=stat["label"],
                    value=stat["value"],
                    x=x_pos, y=y_stats, w=box_w,
                    bg_color=stat.get("bg_color"),
                )

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 5 — ADDRESS INTELLIGENCE
    # Purpose: Show the specific address finding and expose the methodology.
    #          Two-column: flagged address on left, detection steps on right.
    #          Rendered only when result.address is populated.
    # ──────────────────────────────────────────────────────────────────────────
    pdf.set_y(y_stats + 25)

    if result.address:
        pdf.section_label("Address Intelligence")
        y_addr = pdf.get_y()
        addr   = result.address

        # Left panel: the address + match reason
        left_color = RED_100 if addr.is_flagged else GREEN_100
        left_ink   = CRITICAL_RED if addr.is_flagged else PASS_GREEN
        left_label = "SELF-REPORTED ADDRESS - FLAGGED" if addr.is_flagged \
                     else "SELF-REPORTED ADDRESS - VERIFIED"

        pdf.set_fill_color(*left_color)
        pdf.rect(15, y_addr, 85, 28, 'F')
        if addr.is_flagged:
            pdf.set_draw_color(*CRITICAL_RED)
            pdf.set_line_width(0.8)
            pdf.line(15, y_addr, 15, y_addr + 28)

        pdf.set_xy(18, y_addr + 2)
        pdf.set_font("Helvetica", "B", 7)
        pdf.set_text_color(*left_ink)
        pdf.cell(0, 4, left_label, 0, 1)
        pdf.set_x(18)
        pdf.set_font("Helvetica", "B", 9)
        pdf.set_text_color(*SLATE_900)
        pdf.cell(0, 5, addr.reported_address, 0, 1)
        pdf.set_x(18)
        pdf.set_font("Helvetica", "", 7.5)
        pdf.set_text_color(*SLATE_600)
        pdf.multi_cell(79, 4, addr.match_reason)

        # Right panel: methodology
        pdf.set_fill_color(*SLATE_50)
        pdf.rect(105, y_addr, 90, 28, 'F')
        pdf.set_xy(108, y_addr + 2)
        pdf.set_font("Helvetica", "B", 7)
        pdf.set_text_color(*SLATE_400)
        pdf.cell(0, 4, "DETECTION METHODOLOGY", 0, 1)
        pdf.set_x(108)
        pdf.set_font("Helvetica", "", 7.5)
        pdf.set_text_color(*SLATE_600)
        pdf.multi_cell(84, 4, addr.methodology_notes)

        pdf.set_y(y_addr + 33)

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 6 — FINDINGS TABLE
    # Purpose: Every rule check, shown with severity color, category name,
    #          full detail text, data source, and retrieval timestamp.
    #          This is the evidentiary core of the report.
    # ──────────────────────────────────────────────────────────────────────────
    pdf.section_label("Audit Findings - All Checks")

    # Table column header
    y_hdr = pdf.get_y()
    pdf.set_fill_color(*SLATE_900)
    pdf.rect(15, y_hdr, 175, 7, 'F')
    for txt, xpos, w in [
        ("SEVERITY",          15,  22),
        ("CATEGORY",          37,  38),
        ("DETAIL",            75,  85),
        ("SOURCE / TIMESTAMP", 160, 30),
    ]:
        pdf.set_xy(xpos + 1, y_hdr + 1.5)
        pdf.set_font("Helvetica", "B", 6.5)
        pdf.set_text_color(*SLATE_400)
        pdf.cell(w, 4, txt, 0, 0)

    pdf.set_y(y_hdr + 8)

    for f in result.findings:
        pdf.draw_finding_row(
            category=f.category,
            detail=f.detail,
            severity=f.severity,
            source=f.source,
            timestamp=f.retrieved_at,
        )

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 7 — RISK SCORE BREAKDOWN
    # Purpose: Show exactly how the overall score was computed.
    #          Bar chart is proportional to points, color-coded by severity.
    #          Renders only when score_contributors is populated.
    # ──────────────────────────────────────────────────────────────────────────
    if result.score_contributors:
        pdf.ln(3)
        pdf.section_label("Risk Score Breakdown - Weighted Multi-Rule Engine")

        y_score = pdf.get_y()
        h_score = len(result.score_contributors) * 5 + 9
        pdf.set_fill_color(*SLATE_50)
        pdf.rect(15, y_score, 175, h_score, 'F')

        bar_x = 15
        bar_y = y_score + 3
        for contrib in result.score_contributors:
            pdf.set_xy(bar_x + 2, bar_y)
            pdf.set_font("Helvetica", "", 6.5)
            pdf.set_text_color(*SLATE_900)
            pdf.cell(52, 4, contrib.label, 0, 0)
            bar_len = contrib.points * 1.1
            pdf.set_fill_color(*contrib.color)
            pdf.rect(bar_x + 55, bar_y + 0.5, bar_len, 3, 'F')
            pdf.set_xy(bar_x + 55 + bar_len + 1, bar_y)
            pdf.set_font("Helvetica", "B", 6.5)
            pdf.set_text_color(*SLATE_600)
            pdf.cell(10, 4, f"+{contrib.points}", 0, 0)
            bar_y += 5

        pdf.set_xy(130, y_score + 3)
        pdf.set_font("Helvetica", "B", 8)
        pdf.set_text_color(*SLATE_600)
        pdf.cell(0, 5, f"TOTAL RISK SCORE:  {result.overall_risk_score} / 100", 0, 1, 'R')
        pdf.set_x(130)
        pdf.set_font("Helvetica", "", 7)
        pdf.cell(0, 4, ">=80 CRITICAL  |  >=50 HIGH-RISK  |  >=20 ELEVATED  |  <20 VERIFIED",
                 0, 1, 'R')

    # ──────────────────────────────────────────────────────────────────────────
    # ZONE 8 — AUDIT CONCLUSION & RECOMMENDED ACTION
    # Purpose: Decision instruction for the coordinator.
    #          Headline is the action. Body is the justification.
    #          Action line is the specific next step.
    #          All three strings are computed by the risk engine, not here.
    # ──────────────────────────────────────────────────────────────────────────
    pdf.ln(5)
    pdf.section_label("Audit Conclusion & Recommended Action")

    y_conc = pdf.get_y()

    # Box color tracks the risk tier
    _, box_bg = TIER_COLORS.get(result.risk_tier, (SLATE_600, SLATE_100))
    ink, _    = TIER_COLORS.get(result.risk_tier, (SLATE_600, SLATE_100))

    pdf.set_fill_color(*box_bg)
    pdf.rect(15, y_conc, 175, 30, 'F')

    if result.risk_tier in ("CRITICAL", "HIGH-RISK"):
        pdf.set_draw_color(*CRITICAL_RED)
        pdf.set_line_width(1.5)
        pdf.line(15, y_conc, 15, y_conc + 30)

    if result.conclusion_headline:
        pdf.set_xy(19, y_conc + 3)
        pdf.set_font("Helvetica", "B", 9)
        pdf.set_text_color(*ink)
        pdf.cell(0, 5, result.conclusion_headline, 0, 1)

    if result.conclusion_body:
        pdf.set_x(19)
        pdf.set_font("Helvetica", "", 8.5)
        pdf.set_text_color(*SLATE_800)
        pdf.multi_cell(168, 5, result.conclusion_body)

    if result.conclusion_action_line:
        pdf.set_xy(19, pdf.get_y() + 1)
        pdf.set_font("Helvetica", "B", 7)
        pdf.set_text_color(*SLATE_600)
        pdf.cell(0, 4, result.conclusion_action_line, 0, 1)

    return bytes(pdf.output())


# ══════════════════════════════════════════════════════════════════════════════
# SECTION 5 — DEMO (run this file directly to generate a sample report)
# Replace this block with your actual run_audit() call in production.
# ══════════════════════════════════════════════════════════════════════════════

if __name__ == "__main__":

    sample_result = AuditResult(
        dot_number   = "3956733",
        legal_name   = "BLAKE FREIGHT AND LOGISTICS LLC",
        audit_id     = "ISP-3956733-20240115",
        station      = "DENVER - DEN3",
        audit_ts     = "2024-01-15T09:41:02Z",
        overall_risk_score = 75,
        risk_tier    = "HIGH-RISK",
        banner_text  = "DO NOT APPROVE ROUTE ASSIGNMENT PENDING MANUAL REVIEW",

        stat_row = [
            {"label": "Power Units",        "value": "0",       "anomaly": True,
             "note": "Zero fleet = cannot\noperate as asset carrier"},
            {"label": "Registered Drivers", "value": "1",       "anomaly": True,
             "note": "Driver w/o vehicle:\noperationally inconsistent"},
            {"label": "Oper. Authority",    "value": "ACTIVE",  "anomaly": False,
             "bg_color": GREEN_100},
            {"label": "Safety Rating",      "value": "UNRATED", "anomaly": False,
             "bg_color": AMBER_100},
        ],

        address = AddressIntelligence(
            reported_address  = "1312 17TH ST #1400, DENVER, CO 80202",
            fmcsa_address     = "1312 17TH ST #1400, DENVER, CO 80202",
            is_flagged        = True,
            match_reason      = (
                "Matched: Regus Denver shared office facility. "
                "No commercial truck parking at this address. "
                "Zoning: mixed-use commercial."
            ),
            methodology_notes = (
                "1. Address string scanned against known virtual-office keyword list "
                "(Regus, WeWork, UPS Store, etc.).\n"
                "2. Geocoded via Google Maps API - place type returned as 'establishment' "
                "(shared commercial, not industrial).\n"
                "3. Cross-referenced against FMCSA physical address on record."
            ),
        ),

        findings = [
            RiskFinding(
                category     = "ZERO POWER UNITS",
                detail       = (
                    "FMCSA record shows 0 registered power units. An entity with no "
                    "vehicles cannot be an asset-based carrier. Contradicts operating "
                    "authority status."
                ),
                severity     = "CRITICAL",
                source       = "FMCSA SAFER",
                retrieved_at = "2024-01-15 09:41Z",
                weight       = 45,
            ),
            RiskFinding(
                category     = "VIRTUAL OFFICE FLAG",
                detail       = (
                    "1312 17th St #1400 matches Regus Denver - a known shared office / "
                    "mail-forwarding facility. No truck parking capacity at this location."
                ),
                severity     = "HIGH",
                source       = "Geocoding + Address DB",
                retrieved_at = "2024-01-15 09:41Z",
                weight       = 20,
            ),
            RiskFinding(
                category     = "SAFETY RATING: UNRATED",
                detail       = (
                    "Carrier has no FMCSA safety rating on file. Unrated status with "
                    "0 inspections on record indicates newly registered or dormant entity."
                ),
                severity     = "MEDIUM",
                source       = "FMCSA SMS",
                retrieved_at = "2024-01-15 09:41Z",
                weight       = 6,
            ),
            RiskFinding(
                category     = "DRIVER / FLEET RATIO ANOMALY",
                detail       = (
                    "1 driver registered against 0 power units. A driver without an "
                    "assigned vehicle is operationally inconsistent."
                ),
                severity     = "MEDIUM",
                source       = "FMCSA SAFER",
                retrieved_at = "2024-01-15 09:41Z",
                weight       = 4,
            ),
            RiskFinding(
                category     = "INSURANCE ON FILE",
                detail       = "Active BIPD insurance certificate confirmed with FMCSA.",
                severity     = "PASS",
                source       = "FMCSA SAFER",
                retrieved_at = "2024-01-15 09:41Z",
            ),
            RiskFinding(
                category     = "OPERATING AUTHORITY",
                detail       = "DOT operating authority is Active (status code: A).",
                severity     = "PASS",
                source       = "FMCSA SAFER",
                retrieved_at = "2024-01-15 09:41Z",
            ),
        ],

        score_contributors = [
            ScoreContributor("Zero Power Units",       45, CRITICAL_RED),
            ScoreContributor("Virtual Office Address", 20, CRITICAL_RED),
            ScoreContributor("Unrated Safety Rating",   6, WARNING_AMBER),
            ScoreContributor("Driver/Fleet Mismatch",   4, WARNING_AMBER),
        ],

        conclusion_headline    = "ACTION REQUIRED - DO NOT ASSIGN ROUTES PENDING MANUAL REVIEW",
        conclusion_body        = (
            "BLAKE FREIGHT AND LOGISTICS LLC presents two independent critical anomalies: "
            "zero power units on the FMCSA record despite an active operating authority, "
            "and a registered address matching a known virtual office facility with no "
            "truck-parking capacity. Either finding alone would warrant elevated scrutiny. "
            "Together, they indicate a probable shell registration. "
            "Hub Coordinator must physically verify vehicle presence at the station "
            "and obtain documentation before authorizing any route assignment."
        ),
        conclusion_action_line = (
            "Recommended: Request Certificate of Insurance, fleet photos, "
            "and lease/title documentation before next check-in."
        ),
    )

    pdf_bytes = generate_audit_report(sample_result)
    out_path  = "/mnt/user-data/outputs/isp_audit_report.pdf"
    with open(out_path, "wb") as f:
        f.write(pdf_bytes)
    print(f"Report written to {out_path}")

    Now I have everything I need. Let me write the clean, fully refactored version with clear explanations of every structural change.Both files are ready — the PDF output and the fully refactored script. Here is exactly what changed and why.

---

## The Three Structural Changes

### 1. The function signature changed completely

**Before:**
```python
def generate_audit_report(isp_data: dict, drivers_count: int) -> bytes:
```

**After:**
```python
def generate_audit_report(audit_result: AuditResult) -> bytes:
```

A raw `dict` has no contract — any key can be missing or wrong and you find out at render time. `AuditResult` is a typed dataclass, so your IDE and the runtime both enforce what must exist before the PDF even starts. The `drivers_count` integer disappears because fleet/driver data now lives inside `AuditResult.stat_row` alongside all other snapshot values.

---

### 2. The class became a toolkit, not a decision-maker

**Before**, `ISPCompliancePDF` contained if/else logic that decided what text to print based on subscription status and flags. The class was simultaneously a fraud analyst and a printer.

**After**, `AuditReportPDF` contains only drawing primitives. Every method has one job:

| Method | Does exactly one thing |
|---|---|
| `draw_risk_badge()` | Draws a colored badge at (x, y) |
| `draw_anomaly_stat()` | Draws a red stat box at (x, y) |
| `draw_normal_stat()` | Draws a neutral stat box at (x, y) |
| `draw_finding_row()` | Draws one table row |
| `section_label()` | Draws a section header + rule |

The method doesn't know if `power_units = 0` is bad. `generate_audit_report()` knows that, and tells the method which box type to draw by calling `draw_anomaly_stat` vs. `draw_normal_stat`.

---

### 3. Every optional section is data-driven, not code-driven

**Before**, zones like the banner and address block were always rendered, just with different text.

**After**, three zones are conditionally skipped based purely on whether the data exists:

```python
if result.banner_text:          # Zone 3 — skip if no critical anomalies
    ...

if result.address:              # Zone 5 — skip if no address analysis ran
    ...

if result.score_contributors:   # Zone 7 — skip if no scoring breakdown
    ...
```

This means the same renderer works for a clean VERIFIED report (no banner, green boxes, no score bar chart) and a CRITICAL report without any code changes — just different data in the `AuditResult`.