(() => {
  "use strict";
  const root = document.documentElement;
  const themeButton = document.getElementById("themeToggle");
  const langButton = document.getElementById("langToggle");
  const savedTheme = localStorage.getItem("m7md-polls-theme") || "dark";
  const savedLang = localStorage.getItem("m7md-polls-lang") || "ar";
  let language = savedLang;

  const translations = {
    "لوحة التحكم":"Control Panel","منصتك التفاعلية":"Your Interactive Platform",
    "شارك، تعلّم،":"Participate, Learn,","واكتشف!":"and Discover!",
    "اختر ما تريد فعله، واستخدم رمزك الشخصي.":"Choose what you want to do and use your personal code.",
    "الرمز الشخصي":"Personal Code","أدخل الرمز الذي وصلك":"Enter the code you received",
    "دخول اللغز / الامتحان / الاستطلاع":"Enter Puzzle / Exam / Poll",
    "مراجعة التصحيح":"Review Results","تسجيل الخروج":"Log Out",
    "CONTROL CENTER":"CONTROL CENTER","لوحة التحكم":"Control Panel",
    "سجّل الدخول بحساب مشرف تم إنشاؤه من لوحة Supabase.":"Sign in with an administrator account created in Supabase.",
    "البريد الإلكتروني":"Email Address","كلمة المرور":"Password","تسجيل الدخول":"Sign In",
    "إنشاء نشاط جديد":"Create New Activity","نشاط جديد":"New Activity",
    "عنوان النشاط":"Activity Title","نوع النشاط":"Activity Type",
    "استطلاع رأي":"Poll","لغز":"Puzzle","امتحان":"Exam",
    "وصف مختصر":"Short Description","اكتب تعليمات للمشاركين...":"Write instructions for participants...",
    "أسماء المشاركين (كل اسم بسطر مستقل)":"Participant Names (one name per line)",
    "محمد\nأحمد\nسارة":"Mohammad\nAhmad\nSarah",
    "سيُنشأ كود دخول خاص لكل اسم، ولا يستطيع استخدامه إلا لنشاطه المخصص.":"A unique access code will be created for each participant.",
    "الأسئلة":"Questions","＋ إضافة سؤال":"＋ Add Question",
    "إنشاء النشاط وتوليد الكود":"Create Activity & Generate Codes",
    "أنشطتي":"My Activities","إتمام التغييرات":"Save Changes",
    "إغلاق":"Close","إلغاء":"Cancel","حذف":"Delete","تعديل":"Edit",
    "السابق":"Previous","التالي ←":"Next →","تسليم الإجابات":"Submit Answers",
    "اكتب السؤال هنا":"Enter the question here","نص السؤال":"Question Text",
    "نوع السؤال":"Question Type","اختياري":"Multiple Choice","كتابي":"Written",
    "الخيار الأول":"Option 1","＋ خيار":"＋ Add Option",
    "الإجابة الصحيحة":"Correct Answer","الإجابة النموذجية":"Model Answer",
    "اكتب الإجابة الصحيحة النموذجية":"Enter the model answer",
    "اكتب إجابتك هنا...":"Type your answer here...",
    "مشارك":"Participant","النتائج":"Results","إغلاق النتائج":"Close Results",
    "إدارة المشاركين":"Manage Participants","إضافة مشاركين جدد أو حذف مشارك أو إعادة المحاولة لشخص محدد.":"Add participants, remove a participant, or reset an individual attempt.",
    "إضافة أسماء جديدة (كل اسم بسطر)":"Add New Names (one per line)",
    "إضافة وتوليد الأكواد":"Add & Generate Codes","إعادة الامتحان":"Reset Attempt",
    "حفظ التصحيح لهذا المشارك":"Save Grade for This Participant",
    "نتيجة التصحيح":"Grading Result","لم يتم التصحيح":"Not Graded",
    "✓ صحيحة":"✓ Correct","✗ خاطئة":"✗ Incorrect",
    "بانتظار التصحيح الكتابي":"Waiting for Written Grading",
    "تم التصحيح":"Graded","اسم المشارك":"Participant Name",
    "شكراً لمشاركتك":"Thank you for participating",
    "تم استلام إجاباتك بنجاح":"Your answers have been received",
    "تم إرسال إجاباتك بنجاح!":"Your answers were submitted successfully!",
    "تم إرسال مشاركتك بنجاح!":"Your participation was submitted successfully!",
    "جارٍ تسجيل الدخول...":"Signing in...",
    "جارٍ تحميل النتائج...":"Loading results...",
    "لا توجد مشاركات حتى الآن.":"There are no submissions yet.",
    "لا توجد أنشطة بعد.":"There are no activities yet.",
    "النتيجة النهائية":"Final Score","النتيجة الحالية":"Current Score",
    "الإجابة الصحيحة:":"Correct Answer:","إجابتك:":"Your Answer:",
    "السؤال":"Question","من":"of","نتيجتك:":"Your Score:",
    "نشط":"Active","متوقف":"Inactive","تفعيل":"Activate","إيقاف":"Deactivate",
    "نسخ":"Copy","السابق":"Previous","الرمز:":"Code:",
    "مراجعة التصحيح":"Review Grading","نتائج التصويت":"Poll Results",
    "ملخص التصويت":"Poll Summary","تفاصيل المشاركات والتصحيح":"Submission & Grading Details",
    "وصف":"Description","إتمام التغييرات":"Save Changes",
    "تغيير المظهر":"Change Theme"
  };

  const reverse = Object.fromEntries(Object.entries(translations).map(([a,b]) => [b,a]));
  function translateText(text) {
    const trimmed = text.trim();
    if (!trimmed) return text;
    const dict = language === "en" ? translations : reverse;
    if (dict[trimmed]) return text.replace(trimmed, dict[trimmed]);
    // Common dynamic messages and labels containing a changing name, title, or number.
    if (language === "en") {
      return text
        .replace(/السؤال (\d+) من (\d+)/g, "Question $1 of $2")
        .replace(/⏱ (\d+) ثانية/g, "⏱ $1 sec")
        .replace(/مشارك (\d+)/g, "Participant $1")
        .replace(/نتيجتك: /g, "Your Score: ")
        .replace(/النتيجة الحالية:/g, "Current Score:")
        .replace(/النتيجة النهائية:/g, "Final Score:")
        .replace(/عدد المشاركات:/g, "Submissions:")
        .replace(/إجابة المشارك:/g, "Participant's Answer:")
        .replace(/جارٍ/g, "Loading")
        .replace(/تعذر/g, "Could not")
        .replace(/تم بنجاح/g, "Completed successfully");
    }
    return text;
  }
  function translateTree(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const updated = translateText(node.nodeValue);
      if (updated !== node.nodeValue) node.nodeValue = updated;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches("input,textarea")) {
      for (const attr of ["placeholder","aria-label","title"]) {
        const value = node.getAttribute(attr);
        if (value) {
          const next = translateText(value);
          if (next !== value) node.setAttribute(attr, next);
        }
      }
    }
    node.childNodes.forEach(translateTree);
  }
  function applyLanguage() {
    language = language === "ar" ? "en" : "ar";
    localStorage.setItem("m7md-polls-lang", language);
    root.lang = language;
    root.dir = language === "ar" ? "rtl" : "ltr";
    langButton.textContent = language === "ar" ? "English" : "العربية";
    document.title = language === "ar" ? "M7MD Polls | منصة الأنشطة" : "M7MD Polls | Activities Platform";
    translateTree(document.body);
  }
  function applySavedLanguage() {
    root.lang = language;
    root.dir = language === "ar" ? "rtl" : "ltr";
    langButton.textContent = language === "ar" ? "English" : "العربية";
    document.title = language === "ar" ? "M7MD Polls | منصة الأنشطة" : "M7MD Polls | Activities Platform";
    if (language === "en") translateTree(document.body);
  }
  function setTheme(theme) {
    root.dataset.theme = theme;
    localStorage.setItem("m7md-polls-theme", theme);
    themeButton.textContent = theme === "dark" ? "☀️ فاتح" : "🌙 داكن";
    themeButton.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
  }
  themeButton.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
  langButton.addEventListener("click", applyLanguage);
  setTheme(savedTheme);
  applySavedLanguage();

  // Translate newly-created activity cards, dialogs, and questions too.
  const observer = new MutationObserver(records => {
    if (language !== "en") return;
    for (const record of records) {
      record.addedNodes.forEach(translateTree);
      if (record.type === "characterData") translateTree(record.target);
    }
  });
  observer.observe(document.body, {subtree:true, childList:true, characterData:true});
})();
