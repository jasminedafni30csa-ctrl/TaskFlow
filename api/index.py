"""Python backend API for Task Manager (syncs Excel workbook + Drive metadata)."""
import json
import os
from http.server import BaseHTTPRequestHandler
from pathlib import Path

DRIVE_FOLDER_ID = "1OMQKSq82f7a5qY1sjoWF_TfT6Z5eayc-"
DRIVE_FOLDER_URL = f"https://drive.google.com/drive/folders/{DRIVE_FOLDER_ID}?usp=sharing"
ROOT = Path(__file__).resolve().parent.parent
EXCEL_PATH = ROOT / "data" / "task_manager.xlsx"


def sync_excel(payload: dict):
    import openpyxl
    os.makedirs(EXCEL_PATH.parent, exist_ok=True)
    if EXCEL_PATH.exists():
        wb = openpyxl.load_workbook(EXCEL_PATH)
    else:
        wb = openpyxl.Workbook()

    def write_sheet(name, headers, rows):
        if name in wb.sheetnames:
            ws = wb[name]
            ws.delete_rows(1, ws.max_row)
        else:
            ws = wb.create_sheet(title=name)
        ws.append(headers)
        for r in rows:
            ws.append(r)

    mgr = payload.get("leader") or {}
    people_rows = [["MGR", mgr.get("name", "Manager"), mgr.get("username", ""), mgr.get("email", ""), mgr.get("phone", ""), mgr.get("dob", ""), mgr.get("gender", ""), "manager", mgr.get("role", "Manager")]]
    for p in payload.get("students", []):
        people_rows.append([p.get("id", ""), p.get("name", ""), p.get("username", ""), p.get("email", ""), p.get("phone", ""), p.get("dob", ""), p.get("gender", ""), p.get("category", "follower"), p.get("role", "")])
    write_sheet("People", ["ID", "Full Name", "Username", "Email", "Phone", "DOB", "Gender", "Category", "Role"], people_rows)

    task_rows = []
    for t in payload.get("tasks", []):
        assigned = "All" if t.get("assignedTo") == "all" else ", ".join(t.get("assignedTo") or [])
        task_rows.append([t.get("id", ""), t.get("title", ""), t.get("desc", ""), t.get("priority", "Medium"), t.get("dueDate", ""), t.get("dueTime", ""), assigned, "One at a time" if t.get("sequential") else "All", len(t.get("checklist") or [])])
    write_sheet("Tasks", ["Task ID", "Title", "Description", "Priority", "Due Date", "Due Time", "Assigned To", "Dependency", "Checklist Count"], task_rows)

    sub_rows = []
    for s in payload.get("submissions", []):
        sub_rows.append([s.get("id", ""), s.get("taskId", ""), s.get("taskTitle", ""), s.get("studentId", ""), s.get("studentName", ""), s.get("status", ""), s.get("mark", ""), s.get("remark", ""), s.get("submittedAt", ""), DRIVE_FOLDER_URL])
    write_sheet("Submissions_Scores", ["Submission ID", "Task ID", "Task Title", "Person ID", "Person Name", "Status", "Mark / Score", "Remark", "Submitted At", "Drive Link"], sub_rows)

    grade_rows = []
    attempts = payload.get("quiz_attempts") or {}
    for qz in payload.get("quizzes", []):
        qid = qz.get("id", "")
        for sid, res in (attempts.get(qid) or {}).items():
            grade_rows.append([qid, qz.get("title", ""), sid, sid, res.get("score", 0), res.get("total", 0), f"{res.get('pct', 0)}%", res.get("at", "")])
    write_sheet("Quiz_Grades", ["Quiz ID", "Quiz Title", "Student ID", "Student Name", "Score", "Total", "Percentage", "Submitted At"], grade_rows)

    drive_rows = []
    for f in payload.get("drive_files", []):
        cat = f.get("category", "General")
        drive_rows.append([f.get("id", ""), f.get("name", ""), f.get("size", ""), cat, f.get("uploadedBy", ""), DRIVE_FOLDER_URL, f.get("savedAt", "")])
    write_sheet("Drive_Files", ["File ID", "File Name", "Size", "Category Folder", "Uploaded By", "Drive Folder Link", "Saved At"], drive_rows)

    meet_rows = [[m.get("id", ""), m.get("title", ""), m.get("oneLine", ""), m.get("date", ""), m.get("time", ""), m.get("notes", "")] for m in payload.get("meetings", [])]
    write_sheet("Meetings", ["Meeting ID", "Title", "One-Line Summary", "Date", "Time", "Notes"], meet_rows)

    ann_rows = [[a.get("id", ""), a.get("title", ""), a.get("text", ""), a.get("by", ""), a.get("updatedAt", a.get("at", ""))] for a in payload.get("announcements", [])]
    write_sheet("Announcements", ["Announcement ID", "Title", "Message", "Author", "Updated At"], ann_rows)

    poll_rows = [[pl.get("id", ""), pl.get("question", ""), " | ".join(pl.get("options") or []), len(pl.get("votes") or {}), pl.get("dueDate", ""), pl.get("dueTime", "")] for pl in payload.get("polls", [])]
    write_sheet("Polls", ["Poll ID", "Question", "Options", "Total Votes", "Due Date", "Due Time"], poll_rows)

    wb.save(EXCEL_PATH)
    return str(EXCEL_PATH)


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"ok": True, "drive_folder": DRIVE_FOLDER_URL, "excel_path": str(EXCEL_PATH)}).encode("utf-8"))

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            payload = json.loads(raw.decode("utf-8"))
            path = sync_excel(payload)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": True, "saved": path, "drive_folder": DRIVE_FOLDER_URL}).encode("utf-8"))
        except Exception as e:
            self.send_response(500)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode("utf-8"))
