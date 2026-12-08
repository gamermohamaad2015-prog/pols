-- M7MD Polls: صلاحيات لوحة المشرف لتعديل وحذف الأنشطة والمشاركين
-- شغّل هذا الملف مرة واحدة من Supabase SQL Editor.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.activities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.participants TO authenticated;
GRANT SELECT ON public.submissions TO authenticated;
NOTIFY pgrst, 'reload schema';
