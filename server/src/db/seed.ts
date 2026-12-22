import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { newTrackingId } from '../services/tracking.js';
import { CATEGORY_DEPARTMENT, SLA_DAYS, type Category, type Priority, type Role, type Status } from '../types.js';
import { db } from './index.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface DemoComplaint {
  student: 'student' | 'second';
  category: Category;
  priority: Priority;
  title: string;
  description: string;
  ageDays: number;
  status: Status;
  /** Hours after submission at which work started / the complaint was closed. */
  startedAfter?: number;
  closedAfter?: number;
  remark?: string;
  closingRemark?: string;
  comments?: { by: 'student' | 'staff'; after: number; body: string }[];
  rating?: number;
  feedback?: string;
}

const DEMO_COMPLAINTS: DemoComplaint[] = [
  {
    student: 'student', category: 'IT Services', priority: 'High', ageDays: 1, status: 'Pending',
    title: 'Campus Wi-Fi drops every few minutes in Block C',
    description: 'Since Monday the Wi-Fi on the second floor of Block C disconnects every five to ten minutes. It affects online lab submissions and several classmates have the same problem.',
  },
  {
    student: 'student', category: 'Hostel', priority: 'High', ageDays: 4, status: 'In Progress', startedAfter: 7,
    title: 'No hot water in Hostel 2, third floor',
    description: 'The geyser serving the third-floor washrooms has stopped working. We have had no hot water for four days and the caretaker says a part needs to be ordered.',
    remark: 'Electrician has inspected the geyser. A replacement heating element has been ordered.',
    comments: [
      { by: 'staff', after: 8, body: 'Until the part arrives, please use the first-floor washrooms, which have hot water from 6 to 9 am.' },
      { by: 'student', after: 30, body: 'Thank you. Could you share when the part is expected?' },
    ],
  },
  {
    student: 'student', category: 'Examination', priority: 'Medium', ageDays: 38, status: 'Resolved', startedAfter: 20, closedAfter: 76,
    title: 'Marks for Data Structures mid-term not updated',
    description: 'My mid-term marks for Data Structures (CS201) still show as absent on the portal, although I sat the exam and signed the attendance sheet.',
    remark: 'Attendance sheet requested from the invigilator.',
    closingRemark: 'Attendance verified and the correct marks are now visible on the portal.',
    comments: [{ by: 'staff', after: 22, body: 'Please keep your hall ticket handy in case we need the seat number.' }],
    rating: 5, feedback: 'Quick and clear communication throughout.',
  },
  {
    student: 'second', category: 'Infrastructure', priority: 'Low', ageDays: 6, status: 'Pending',
    title: 'Broken chairs in Lecture Hall 4',
    description: 'Five chairs in the last two rows of Lecture Hall 4 have broken backrests. Students end up standing at the back when the class is full.',
  },
  {
    student: 'second', category: 'Academics', priority: 'Medium', ageDays: 3, status: 'In Progress', startedAfter: 26,
    title: 'Elective registration shows a clash that does not exist',
    description: 'The portal blocks me from registering for Machine Learning because of a timetable clash with Operating Systems, but the two are on different days.',
    remark: 'Checking the timetable data with the programme coordinator.',
  },
  {
    student: 'second', category: 'IT Services', priority: 'Medium', ageDays: 67, status: 'Resolved', startedAfter: 5, closedAfter: 52,
    title: 'Unable to reset college email password',
    description: 'The password reset link for my college email expires immediately after I open it. I have tried three browsers and two devices.',
    remark: 'Issue reproduced. Resetting the account manually.',
    closingRemark: 'Account reset and a new temporary password was issued at the IT Cell counter.',
    rating: 4, feedback: 'Solved, although I had to visit the counter in person.',
  },
  {
    student: 'student', category: 'Infrastructure', priority: 'High', ageDays: 96, status: 'Resolved', startedAfter: 3, closedAfter: 40,
    title: 'Water leaking near the electrical panel in the library',
    description: 'Water is dripping from the ceiling beside the electrical panel on the ground floor of the library. This looks dangerous and needs attention soon.',
    remark: 'Area cordoned off and power to the panel isolated.',
    closingRemark: 'Pipe joint replaced and the panel was inspected and certified safe.',
    rating: 5, feedback: 'Very fast response to a safety issue.',
  },
  {
    student: 'student', category: 'Other', priority: 'Low', ageDays: 52, status: 'Rejected', startedAfter: 48, closedAfter: 120,
    title: 'Request for a personal parking slot',
    description: 'I commute by motorcycle and would like a reserved parking slot near the main gate because the student area fills up by 9 am.',
    remark: 'Reviewing the current parking policy.',
    closingRemark: 'Reserved slots are limited to staff and accessible parking. The overflow lot behind the sports complex is open to students.',
  },
  {
    student: 'second', category: 'Hostel', priority: 'Medium', ageDays: 124, status: 'Resolved', startedAfter: 30, closedAfter: 170,
    title: 'Mess food served cold during dinner',
    description: 'Dinner after 8.30 pm is regularly served cold in the Hostel 1 mess. Students returning from evening labs are affected the most.',
    remark: 'Discussed with the mess contractor.',
    closingRemark: 'Two food warmers installed, and dinner is now served hot until 9.30 pm.',
    rating: 3, feedback: 'Better now, but it took a week longer than expected.',
  },
  {
    student: 'second', category: 'Examination', priority: 'High', ageDays: 5, status: 'Pending',
    title: 'Two exams scheduled in the same slot',
    description: 'The published end-semester timetable places Discrete Mathematics and Digital Electronics in the same morning slot. Our whole section is registered for both.',
  },
  {
    student: 'student', category: 'Academics', priority: 'Low', ageDays: 151, status: 'Resolved', startedAfter: 70, closedAfter: 190,
    title: 'Lab manual for Physics II is outdated',
    description: 'The lab manual on the portal still refers to equipment that was replaced last year, so the steps for experiments 4 and 7 no longer match.',
    remark: 'Forwarded to the Physics lab coordinator.',
    closingRemark: 'Revised manual uploaded to the portal.',
    rating: 4,
  },
  {
    student: 'student', category: 'IT Services', priority: 'Low', ageDays: 9, status: 'In Progress', startedAfter: 28,
    title: 'Printer in Computer Lab 1 prints faded pages',
    description: 'Printouts from the shared printer in Computer Lab 1 are too faded to read, which is a problem for assignment submissions that must be on paper.',
    remark: 'Toner cartridge replacement scheduled.',
    comments: [{ by: 'staff', after: 29, body: 'Please use the printer in Computer Lab 2 for now.' }],
  },
];

function ensureUser(name: string, email: string, password: string, role: Role, departmentId: number | null): number {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  if (existing) return existing.id;
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash, role, department_id, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(name, email, bcrypt.hashSync(password, 10), role, departmentId, new Date(Date.now() - 200 * DAY).toISOString());
  return Number(result.lastInsertRowid);
}

/** Safe to run on every start: accounts are created only if missing, demo complaints only once. */
export function seed(): void {
  const run = db.transaction(() => {
    const insertDepartment = db.prepare('INSERT OR IGNORE INTO departments (name) VALUES (?)');
    Object.values(CATEGORY_DEPARTMENT).forEach((name) => insertDepartment.run(name));
    const departments = db.prepare('SELECT id, name FROM departments').all() as { id: number; name: string }[];
    const departmentId = (name: string) => departments.find((d) => d.name === name)!.id;

    ensureUser('System Administrator', config.admin.email, config.admin.password, 'admin', null);
    ensureUser('IT Cell Officer', config.staff.email, config.staff.password, 'staff', departmentId('IT Cell'));

    if (db.prepare("SELECT 1 FROM meta WHERE key = 'demo_seeded'").get()) return;

    // One officer per remaining department, sharing the configured staff password.
    ensureUser('Hostel Office Officer', 'hostel.staff@example.com', config.staff.password, 'staff', departmentId('Hostel Office'));
    ensureUser('Academic Affairs Officer', 'academics.staff@example.com', config.staff.password, 'staff', departmentId('Academic Affairs'));
    ensureUser('Maintenance Officer', 'estate.staff@example.com', config.staff.password, 'staff', departmentId('Estate & Maintenance'));
    ensureUser('Examination Officer', 'exams.staff@example.com', config.staff.password, 'staff', departmentId('Examination Cell'));
    ensureUser('Student Welfare Officer', 'welfare.staff@example.com', config.staff.password, 'staff', departmentId('Student Welfare'));

    const students = {
      student: ensureUser('Demo Student', 'student@example.com', 'student123', 'student', null),
      second: ensureUser('Asha Verma', 'asha@example.com', 'student123', 'student', null),
    };

    const insertComplaint = db.prepare(`
      INSERT INTO complaints (tracking_id, student_id, category, priority, title, description, status,
        department_id, due_at, created_at, updated_at, closed_at, rating, feedback)
      VALUES (@tracking_id, @student_id, @category, @priority, @title, @description, @status,
        @department_id, @due_at, @created_at, @updated_at, @closed_at, @rating, @feedback)`);
    const insertActivity = db.prepare(
      'INSERT INTO activities (complaint_id, actor_id, type, message, remark, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const insertComment = db.prepare('INSERT INTO comments (complaint_id, user_id, body, created_at) VALUES (?, ?, ?, ?)');
    const insertNotification = db.prepare(
      'INSERT INTO notifications (user_id, complaint_id, type, message, created_at) VALUES (?, ?, ?, ?, ?)',
    );
    const findOfficer = db.prepare("SELECT id FROM users WHERE role = 'staff' AND department_id = ? ORDER BY id LIMIT 1");

    for (const demo of DEMO_COMPLAINTS) {
      const created = Date.now() - demo.ageDays * DAY;
      const at = (hours: number) => new Date(created + hours * HOUR).toISOString();
      const department = CATEGORY_DEPARTMENT[demo.category];
      const officer = (findOfficer.get(departmentId(department)) as { id: number }).id;
      const studentId = students[demo.student];
      const trackingId = newTrackingId(new Date(created));

      // Build the timeline first so it is stored in chronological order.
      const events: { hours: number; actor: number | null; type: string; message: string; remark?: string }[] = [
        { hours: 0, actor: studentId, type: 'created', message: 'Complaint submitted' },
        { hours: 0, actor: null, type: 'assigned', message: `Assigned to ${department}` },
      ];
      if (demo.startedAfter !== undefined) {
        events.push({ hours: demo.startedAfter, actor: officer, type: 'status', message: 'Status changed from Pending to In Progress', remark: demo.remark });
      }
      for (const comment of demo.comments ?? []) {
        events.push({
          hours: comment.after,
          actor: comment.by === 'staff' ? officer : studentId,
          type: 'comment',
          message: comment.by === 'staff' ? 'Department officer added a comment' : 'Student added a comment',
        });
      }
      if (demo.closedAfter !== undefined) {
        events.push({ hours: demo.closedAfter, actor: officer, type: 'status', message: `Status changed from In Progress to ${demo.status}`, remark: demo.closingRemark });
      }
      if (demo.rating) {
        events.push({ hours: demo.closedAfter! + 10, actor: studentId, type: 'rating', message: `Student rated the resolution ${demo.rating}/5` });
      }
      events.sort((a, b) => a.hours - b.hours);

      const complaintId = Number(
        insertComplaint.run({
          tracking_id: trackingId,
          student_id: studentId,
          category: demo.category,
          priority: demo.priority,
          title: demo.title,
          description: demo.description,
          status: demo.status,
          department_id: departmentId(department),
          due_at: at(SLA_DAYS[demo.priority] * 24),
          created_at: at(0),
          updated_at: at(events[events.length - 1].hours),
          closed_at: demo.closedAfter === undefined ? null : at(demo.closedAfter),
          rating: demo.rating ?? null,
          feedback: demo.feedback ?? null,
        }).lastInsertRowid,
      );
      for (const event of events) {
        insertActivity.run(complaintId, event.actor, event.type, event.message, event.remark ?? null, at(event.hours));
      }
      for (const comment of demo.comments ?? []) {
        insertComment.run(complaintId, comment.by === 'staff' ? officer : studentId, comment.body, at(comment.after));
      }
      if (demo.status === 'Pending') {
        insertNotification.run(officer, complaintId, 'assignment', `New ${demo.priority.toLowerCase()}-priority complaint ${trackingId}: ${demo.title}`, at(0));
      } else if (demo.status === 'In Progress') {
        insertNotification.run(studentId, complaintId, 'status', `${trackingId} is now In Progress`, at(demo.startedAfter!));
      }
    }

    db.prepare("INSERT INTO meta (key, value) VALUES ('demo_seeded', ?)").run(new Date().toISOString());
    console.log(`[seed] Added demo accounts and ${DEMO_COMPLAINTS.length} demo complaints.`);
  });
  run();
}
