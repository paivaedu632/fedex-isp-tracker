from fpdf import FPDF
from datetime import datetime

class RiskReportPDF(FPDF):
    def header(self):
        # --- LOGO & BRANDING ---
        x_offset = 10
        y_offset = 10
        s = 0.8  # Slightly smaller logo for sophistication

        # 1. LOGO: Modern Angular Shield (Slate 900)
        self.set_fill_color(15, 23, 42)
        with self.new_path() as p:
            p.move_to(x_offset + 12*s, y_offset + 2*s)
            p.line_to(x_offset + 3*s, y_offset + 7*s)
            p.line_to(x_offset + 3*s, y_offset + 13*s)
            p.curve_to(x_offset + 3*s, y_offset + 17.97*s, x_offset + 7.03*s, y_offset + 22*s, x_offset + 12*s, y_offset + 22*s)
            p.curve_to(x_offset + 16.97*s, y_offset + 22*s, x_offset + 21*s, y_offset + 17.97*s, x_offset + 21*s, y_offset + 13*s)
            # Right shoulder up
            p.line_to(x_offset + 21*s, y_offset + 7*s)
            # Back to top
            p.line_to(x_offset + 12*s, y_offset + 2*s)

        # 2. ICON: Geometric Truck (Blue 500)
        self.set_fill_color(59, 130, 246)
        self.rect(x_offset + 8.5*s, y_offset + 9.5*s, 5*s, 7*s, 'F')
        self.rect(x_offset + 13*s, y_offset + 9.5*s, 3*s, 7*s, 'F')

        # 3. TEXT BRANDING
        text_x = x_offset + 22*s
        self.set_xy(text_x, y_offset + 2)
        self.set_font("Helvetica", "B", 14)
        self.set_text_color(15, 23, 42) 
        self.cell(self.get_string_width("CARRIER"), 6, "CARRIER", 0, 0)
        
        # Add 1mm gap
        self.set_x(self.get_x() + 1.2)
        self.set_text_color(59, 130, 246)
        self.cell(self.get_string_width("GUARD"), 6, "GUARD", 0, 1) # Line break

        # Subtitle
        self.set_xy(text_x, y_offset + 8)
        self.set_font("Helvetica", "", 7)
        self.set_text_color(100, 116, 139)
        self.cell(0, 4, "ENTERPRISE FREIGHT INTELLIGENCE", 0, 0)

        # Header Line
        self.set_draw_color(226, 232, 240) # Very light gray
        self.set_line_width(0.5)
        self.line(10, 32, 200, 32)
        self.ln(25)

    def footer(self):
        self.set_y(-25)
        self.set_font("Helvetica", "I", 7)
        self.set_text_color(100, 116, 139) # Slate 500
        # Legal Disclaimer
        self.cell(0, 4, "Disclaimer: Automated analysis based on public FMCSA data and third-party signals.", ln=True, align="C")
        self.cell(0, 4, "Not a legal opinion. User must verify independently.", ln=True, align="C")
        # Page Number
        self.set_y(-15)
        self.set_font("Helvetica", "", 7)
        self.set_text_color(148, 163, 184)
        self.cell(0, 10, f"Confidential Assessment | Page {self.page_no()}", 0, 0, 'C')

    def section_title(self, title, x_pos=10):
        self.set_x(x_pos)
        self.set_font("Helvetica", "B", 10)
        self.set_text_color(15, 23, 42)
        self.cell(0, 8, title.upper(), 0, 1)
        # Accent line
        self.set_draw_color(59, 130, 246)
        self.set_line_width(0.5)
        self.line(x_pos, self.get_y(), x_pos + 10, self.get_y())
        self.set_x(x_pos)
        self.ln(4)

    def label_value(self, label, value, x_pos=10, w=90):
        self.set_x(x_pos)
        self.set_font("Helvetica", "B", 7)
        self.set_text_color(100, 116, 139)
        self.cell(w, 4, label.upper(), 0, 2)
        
        self.set_font("Helvetica", "B", 9)
        self.set_text_color(15, 23, 42)
        val_str = str(value) if value else "N/A"
        if len(val_str) > 55:
            val_str = val_str[:52] + "..."
        self.cell(w, 5, val_str, 0, 2)
        self.ln(2)

def generate_carrier_pdf(report_data: dict) -> bytes:
    pdf = RiskReportPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    
    # Extract Data
    meta = report_data["meta"]
    report = report_data["report"]
    data = report["data"]
    details = report["details"]
    
    # Colors
    risk_color_hex = data["risk_color"].lstrip('#')
    risk_rgb = tuple(int(risk_color_hex[i:i+2], 16) for i in (0, 2, 4))
    slate_bg = (241, 245, 249)

    # --- TOP HERO SECTION ---
    pdf.set_fill_color(*slate_bg) 
    pdf.rect(10, 35, 190, 30, 'F')

    pdf.set_xy(15, 40)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(100, 116, 139)
    pdf.cell(50, 5, "TRUST SCORE", 0, 2)
    pdf.set_font("Helvetica", "B", 24)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(50, 10, f"{data['trust_score']}/100", 0, 0)

    pdf.set_xy(70, 42)
    pdf.set_fill_color(*risk_rgb)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 10)
    pdf.cell(40, 8, data["risk_level"], 0, 0, 'C', fill=True) 
    pdf.set_xy(70, 52)
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(100, 116, 139)
    pdf.cell(40, 5, data['recommendation'].replace('_', ' '), 0, 0, 'C')

    pdf.set_xy(140, 40)
    pdf.set_font("Helvetica", "B", 7)
    pdf.cell(50, 4, "VERIFICATION ID", 0, 2)
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(50, 4, meta['verification_id'][:30], 0, 2)
    
    # Stay in metadata column (X=140) to avoid overlapping the left score
    pdf.set_xy(140, pdf.get_y() + 1)
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(100, 116, 139)
    pdf.cell(50, 4, "REPORT GENERATED", 0, 2)
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(50, 4, datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC'), 0, 0)

    pdf.set_y(70) # Clean drop below the hero container

    # --- SUMMARY ---
    pdf.section_title("Summary Assessment", 10)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(51, 65, 85)
    
    start_x = pdf.get_x()
    start_y = pdf.get_y()
    pdf.multi_cell(0, 6, data["summary"], 0, 'L')
    end_y = pdf.get_y()
    
    pdf.set_line_width(1)
    pdf.set_draw_color(*risk_rgb)
    pdf.line(start_x, start_y, start_x, end_y)
    pdf.ln(8)

    # --- TWO COLUMN LAYOUT ---
    col_top_y = pdf.get_y()
    left_col_x = 10
    right_col_x = 110
    col_width = 85

    # LEFT COLUMN
    pdf.set_xy(left_col_x, col_top_y)
    pdf.section_title("Carrier Profile", left_col_x)
    
    pdf.label_value("Entity Name", details['legal_name'], left_col_x, col_width)
    pdf.label_value("DOT Identifier", report['carrier_id'].replace('DOT-', ''), left_col_x, col_width)
    pdf.label_value("Operating Status", details['operating_status'], left_col_x, col_width)
    pdf.label_value("Fleet Capacity", f"{details['power_units']} Power Units", left_col_x, col_width)
    pdf.label_value("Physical Location", details['physical_address'], left_col_x, col_width)
    pdf.label_value("Mailing Address", details['mailing_address'], left_col_x, col_width)

    # RIGHT COLUMN
    pdf.set_xy(right_col_x, col_top_y)
    pdf.section_title("Risk Indicators", right_col_x)

    if data["flags"]:
        flag_map = {
            "FORENSIC_LOCAL_RISK_MATCH": "Virtual Office Hub Detected",
            "FORENSIC_GOOGLE_RISK_TYPE_DETECTED": "High-Risk Address Type",
            "FORENSIC_AI_ANOMALY_DETECTED": "Behavioral Anomaly",
            "FORENSIC_SHIPPING_STORE_MATCH": "Shipping/Postal Store Match",
            "FORENSIC_SUITE_SMALL_FLEET": "Suite Address / Low Unit Count",
            "RISK_SMALL_FLEET": "Carrier Micro-Fleet Detected",
            "RISK_STALE_DATA": "No MCS-150 Update (12+ Mo)",
            "RISK_VIRTUAL_OFFICE": "Physical/Mailing Address Split",
            "RISK_PO_BOX": "Postal Box Address Used",
            "RISK_NOT_AUTHORIZED": "Authority Revoked/Inactive",
        }

        for flag in data["flags"]:
            pdf.set_x(right_col_x)
            # Custom dot/icon
            pdf.set_font("ZapfDingbats", "", 8)
            pdf.set_text_color(*risk_rgb)
            pdf.cell(5, 6, "n", 0, 0)
            
            pdf.set_font("Helvetica", "B", 9)
            pdf.set_text_color(51, 65, 85)
            label = flag_map.get(flag, flag.replace('_', ' ').title())
            pdf.cell(col_width-5, 6, label, 0, 1)
            
            # Sub-separator
            pdf.set_draw_color(241, 245, 249)
            pdf.line(right_col_x, pdf.get_y(), right_col_x + col_width, pdf.get_y())
            pdf.ln(1)
    else:
        pdf.set_x(right_col_x)
        pdf.set_font("Helvetica", "I", 9)
        pdf.set_text_color(148, 163, 184)
        pdf.cell(0, 6, "No high-risk anomalies detected.", 0, 1)

    return bytes(pdf.output())
