/* =========================================================
 * i18n.js — รองรับภาษาไทย/อังกฤษ (NFR-06)
 * ---------------------------------------------------------
 * - ข้อความภาษาไทยเขียนไว้ใน HTML/JS ตรง ๆ (เป็นค่าเริ่มต้น)
 * - ภาษาอังกฤษอยู่ในพจนานุกรม I18N.en
 * - HTML: ใส่ data-i18n="key" (ข้อความ) / data-i18n-ph="key" (placeholder)
 * - JS:   t('key', 'ข้อความไทย', {ตัวแปร})
 * ========================================================= */
const I18N = {
  en: {
    // navigation
    'nav.home': 'Home', 'nav.tasks': 'Tasks', 'nav.notifications': 'Alerts', 'nav.settings': 'Settings',
    'common.back': 'Back', 'common.cancel': 'Cancel', 'common.save': 'Save', 'common.delete': 'Delete',
    'common.edit': 'Edit', 'common.confirm': 'Confirm', 'common.undo': 'Undo', 'common.viewAll': 'View all',
    'common.addTask': 'Add task', 'common.noCategory': 'No category',
    // auth
    'auth.tagline': 'Keep your tasks organised', 'auth.login': 'Sign in', 'auth.register': 'Sign up',
    'auth.email': 'Email', 'auth.password': 'Password', 'auth.name': 'Full name', 'auth.confirm': 'Confirm password',
    'auth.show': 'Show', 'auth.hide': 'Hide', 'auth.forgot': 'Forgot password?', 'auth.or': 'or',
    'auth.google': 'Continue with Google', 'auth.demo': 'Try the demo account', 'auth.demoFill': 'Fill in demo account',
    'auth.pwHint': 'At least 8 characters, with letters and numbers',
    'auth.invalid': 'Incorrect email or password', 'auth.emailTaken': 'This email is already registered',
    'auth.locked': 'Too many attempts. Try again in {s} seconds',
    'auth.https': 'Encrypted connection (HTTPS)', 'auth.nohttps': 'Development mode: not using HTTPS yet',
    'auth.soon': 'Available in the next version', 'auth.outOfScope': 'Google sign-in is not in v1 scope',
    'auth.welcome': 'Welcome, {name}',
    // dashboard
    'dash.hello': 'Hello, {name}', 'dash.today': 'Today', 'dash.overdue': 'Overdue', 'dash.weekDone': 'Done this week',
    'dash.progress': "Today's progress", 'dash.todayTasks': "Today's tasks", 'dash.emptyToday': 'No tasks today. Tap + to add one',
    'dash.emptyOverdue': 'Nothing overdue. Nice work!', 'dash.summary': 'Summary',
    // tasks
    'tasks.title': 'All tasks', 'tasks.search': 'Search tasks...', 'tasks.filter': 'Filter',
    'tab.all': 'All', 'tab.today': 'Today', 'tab.week': 'This week', 'tab.done': 'Done',
    'tasks.sortBy': 'Sort by:', 'sort.priority': 'Priority', 'sort.due': 'Due date', 'sort.created': 'Newest',
    'tasks.swipeHint': 'Swipe left = delete | Swipe right = done', 'tasks.count': '{n} tasks',
    'tasks.empty': 'No tasks match', 'tasks.emptyHint': 'Try another keyword or clear filters',
    'tasks.subtasks': 'Subtasks {d}/{n}', 'tasks.repeat': 'Repeats', 'tasks.lateToday': 'Past due',
    // filter
    'filter.title': 'Filters', 'filter.clear': 'Clear', 'filter.status': 'Status', 'filter.all': 'All',
    'filter.open': 'Open', 'filter.done': 'Done', 'filter.priority': 'Priority', 'filter.category': 'Category',
    'filter.range': 'Date range', 'filter.from': 'From', 'filter.to': 'To', 'filter.show': 'Show results ({n})',
    'filter.rangeError': 'End date must be on or after the start date',
    // priority / reminder / repeat
    'prio.high': 'High', 'prio.medium': 'Medium', 'prio.low': 'Low',
    'rem.none': 'No reminder', 'rem.15m': '15 min before', 'rem.1h': '1 hour before', 'rem.1d': '1 day before',
    'rep.none': 'Does not repeat', 'rep.daily': 'Daily', 'rep.weekly': 'Weekly', 'rep.monthly': 'Monthly',
    'day.today': 'Today', 'day.yesterday': 'Yesterday', 'day.tomorrow': 'Tomorrow', 'due.none': 'No due date',
    // form
    'form.new': 'New task', 'form.edit': 'Edit task', 'form.title': 'Task name', 'form.titlePh': 'e.g. Submit report',
    'form.desc': 'Details', 'form.descPh': 'Add a note...', 'form.date': 'Due date', 'form.time': 'Time',
    'form.priority': 'Priority', 'form.category': 'Category', 'form.reminder': 'Reminder', 'form.repeat': 'Repeat',
    'form.subtasks': 'Subtasks', 'form.addSub': '+ Add subtask', 'form.subPh': 'Subtask name', 'form.saveTask': 'Save task',
    'form.manageCats': 'Manage categories', 'form.titleRequired': 'Please enter a task name',
    'form.dateRequired': 'Pick a due date (needed for time, reminder or repeat)', 'form.past': 'Due date cannot be in the past',
    'form.saved': 'Saved', 'form.updated': 'Changes saved', 'form.removeSub': 'Remove subtask',
    // detail
    'detail.title': 'Task details', 'detail.due': 'Due', 'detail.reminder': 'Reminder', 'detail.repeat': 'Repeat',
    'detail.desc': 'Details', 'detail.noDesc': 'No details', 'detail.subtasks': 'Subtasks',
    'detail.markDone': 'Mark as done', 'detail.markOpen': 'Restore to open', 'detail.delete': 'Delete task',
    'detail.notFound': 'Task not found', 'detail.notFoundHint': 'It may have been deleted',
    'detail.confirmDelete': 'Delete this task?', 'detail.confirmDeleteMsg': '"{title}" and its subtasks will be deleted',
    'detail.completedAt': 'Completed {when}',
    // toasts
    'toast.done': 'Marked as done', 'toast.reopened': 'Restored to open', 'toast.deleted': 'Task deleted',
    'toast.spawned': 'Next occurrence created ({when})', 'toast.rescheduled': 'Rescheduled',
    // notifications
    'notif.title': 'Notifications', 'notif.readAll': 'Mark all read', 'notif.today': 'Today', 'notif.yesterday': 'Yesterday',
    'notif.earlier': 'Earlier', 'notif.soon': 'Due {rel}', 'notif.overdue': 'Overdue',
    'notif.recurringCreated': 'Recurring task created', 'notif.view': 'View', 'notif.snooze': 'Reschedule',
    'notif.done': 'Done', 'notif.end': 'No more notifications', 'notif.empty': "You're all caught up",
    'notif.off': 'Notifications are turned off.', 'notif.turnOn': 'Turn on in Settings', 'notif.deleted': '(task deleted)',
    'notif.new': 'New',
    'snooze.title': 'Reschedule', 'snooze.plus1h': '+1 hour', 'snooze.tomorrow': 'Tomorrow 09:00', 'snooze.nextWeek': '+1 week',
    // categories
    'cat.title': 'Manage categories', 'cat.count': '{n} tasks', 'cat.addTitle': 'New category', 'cat.name': 'Category name',
    'cat.namePh': 'e.g. Health', 'cat.color': 'Colour', 'cat.add': 'Add category',
    'cat.note': 'Deleting a category keeps its tasks; they move to "No category"', 'cat.nameRequired': 'Please enter a name',
    'cat.nameTaken': 'This name already exists', 'cat.colorRequired': 'Please pick a colour', 'cat.added': 'Category added',
    'cat.updated': 'Category updated', 'cat.deleted': 'Category deleted ({n} tasks moved)', 'cat.editTitle': 'Edit category',
    'cat.confirmDelete': 'Delete category "{name}"?', 'cat.empty': 'No categories yet',
    // settings
    'set.title': 'Settings', 'set.usage': 'Preferences', 'set.notify': 'Enable notifications', 'set.defaultReminder': 'Default reminder',
    'set.lang': 'Language', 'set.font': 'Text size', 'font.sm': 'Small', 'font.md': 'Medium', 'font.lg': 'Large',
    'set.cats': 'Manage categories', 'set.account': 'Account & security', 'set.changePw': 'Change password',
    'set.backup': 'Back up data', 'set.lastBackup': 'Last: {when}', 'set.never': 'Never', 'set.reset': 'Reset demo data',
    'set.logout': 'Sign out', 'set.deleteAccount': 'Delete account and all data',
    'set.pwCurrent': 'Current password', 'set.pwNew': 'New password', 'set.pwConfirm': 'Confirm new password',
    'set.pwWrong': 'Current password is incorrect', 'set.pwChanged': 'Password changed', 'set.backedUp': 'Backup downloaded',
    'set.confirmLogout': 'Sign out?', 'set.deleteMsg': 'This permanently deletes your account, tasks and categories. It cannot be undone. Enter your password to confirm.',
    'set.resetMsg': 'All data in this browser will be replaced with sample data, and you will be signed out.',
    'set.saved': 'Settings saved',
    // validation
    'v.required': 'This field is required', 'v.email': 'Invalid email format', 'v.min': 'At least {n} characters',
    'v.max': 'No more than {n} characters', 'v.password': 'Password must include letters and numbers', 'v.match': 'Passwords do not match',
    // misc
    'offline': 'You are offline — changes are saved on this device and will sync when back online',
  },
};

/** ภาษาปัจจุบัน: จากการตั้งค่าผู้ใช้ → จากเครื่อง → ไทย */
function currentLang() {
  try {
    const u = typeof Store !== 'undefined' && Store.currentUser();
    if (u) return u.settings.lang || 'th';
  } catch (_) { /* ยังไม่ได้เข้าสู่ระบบ */ }
  return localStorage.getItem('taskmate:lang') || 'th';
}

/** แปลข้อความ: t('key', 'ข้อความไทย', { n: 3 }) */
function t(key, th, vars) {
  let s = (currentLang() === 'en' && I18N.en[key]) || th || key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}

/** แปลองค์ประกอบใน HTML ที่มี data-i18n */
function applyI18n(root = document) {
  const lang = currentLang();
  document.documentElement.lang = lang;
  if (lang !== 'en') return; // HTML เขียนเป็นภาษาไทยอยู่แล้ว
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const v = I18N.en[el.dataset.i18n];
    if (v) el.textContent = v;
  });
  root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    const v = I18N.en[el.dataset.i18nPh];
    if (v) el.placeholder = v;
  });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => {
    const v = I18N.en[el.dataset.i18nLabel];
    if (v) el.setAttribute('aria-label', v);
  });
}
