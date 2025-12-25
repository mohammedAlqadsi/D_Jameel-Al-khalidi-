# خطوات نشر المشروع على GitHub 🚀

## الخطوة 1: أنشئ حساب GitHub (إذا كنت لم تفعل)
https://github.com/signup

## الخطوة 2: أنشئ Repository جديد
1. اذهب إلى https://github.com/new
2. اكتب اسم المستودع: `clinic-management-app`
3. اكتب الوصف: "نظام إدارة العيادة الطبية - د/ جميل الخالدي"
4. اختر "Public" لجعله عام
5. اضغط "Create repository"

## الخطوة 3: رفع الملفات عن طريق Terminal

### تثبيت Git (إذا كنت لم تفعل)
- **Windows:** https://git-scm.com/download/win
- **macOS:** `brew install git`
- **Linux:** `sudo apt install git`

### أوامر رفع المشروع

```bash
# انتقل إلى مجلد المشروع
cd "c:\Users\asus\Desktop\net1 - Copy (2)"

# هيّا Git
git init
git add .
git commit -m "Initial commit - Clinic Management System"

# أضف رابط GitHub (استبدل بيانات حسابك)
git remote add origin https://github.com/YOUR_USERNAME/clinic-management-app.git

# رفع الملفات
git branch -M main
git push -u origin main
```

## الخطوة 4: فعّل GitHub Pages

1. اذهب إلى صفحة المستودع على GitHub
2. اضغط على "Settings"
3. اختر "Pages" من الجانب الأيسر
4. اختر "Deploy from a branch" تحت "Source"
5. اختر "main" و folder "/" 
6. اضغط "Save"

## الخطوة 5: احصل على رابط الموقع

بعد بضع دقائق، ستجد رابط موقعك:
```
https://YOUR_USERNAME.github.io/clinic-management-app
```

## اختبار الموقع
1. افتح الرابط في المتصفح
2. تحقق من أن التطبيق يعمل
3. اختبر الوظائف الأساسية
4. اختبر العمل بدون انترنت (افصل الانترنت أو استخدم Offline Mode في DevTools)

## ملاحظات مهمة 📝
- تأكد من أنك استخدمت اسم المستخدم والبريد الصحيح في Git
- قد يستغرق رفع الملفات من 1-2 دقيقة
- GitHub Pages قد يحتاج عدة دقائق لتفعيل الموقع
- يمكنك تحديث الملفات بأي وقت بـ `git push`

## مثال كامل في PowerShell:

```powershell
# أنشئ مجلد للمشروع (اختياري)
mkdir clinic-app
cd clinic-app

# انسخ الملفات هنا أو انقل المجلد

# هيّا المشروع
git init
git config user.name "Your Name"
git config user.email "your.email@example.com"
git add .
git commit -m "Initial commit - نظام إدارة العيادة الطبية"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/clinic-management-app.git
git push -u origin main
```

---

**تم! الآن لديك موقع ويب مجاني على GitHub Pages! 🎉**
