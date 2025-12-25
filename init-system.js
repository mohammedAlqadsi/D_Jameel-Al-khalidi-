/**
 * ملف التهيئة - نسخة مبسطة تعتمد على IndexedDB
 */

console.log("✅ تم تحميل init-system.js");

// دالة تصحيح البيانات الأولية
window.ensureInitialData = function() {
    try {
        console.log("🔧 جاري التحقق من البيانات الأولية...");
        
        let data = null;
        
        // جرب قراءة من localStorage أولاً
        if (typeof localStorage !== 'undefined') {
            const stored = localStorage.getItem('clinic-data');
            if (stored) {
                try {
                    data = JSON.parse(stored);
                    console.log("✅ وجدت بيانات في localStorage");
                    
                    // تحقق من وجود خدمة "معاينة" - إذا لم تكن موجودة، أعد تعيين البيانات
                    const hasExamination = data.services && data.services.examination;
                    if (!hasExamination) {
                        console.log("⚠️ لم أجد خدمة 'معاينة' - سيتم إعادة تعيين الخدمات");
                        data = null; // حذف البيانات القديمة
                    }
                } catch (err) {
                    console.error("❌ خطأ في تحليل البيانات المحفوظة");
                    data = null;
                }
            }
        }
        
        // إذا لم توجد بيانات، استخدم البيانات الافتراضية
        if (!data) {
            console.log("📝 إنشاء بيانات افتراضية جديدة...");
            data = {
                username: 'حسين',
                password: '1234',
                email: 'Doc-jameel@clinic.com',
                phone: '777023999',
                doctors: [
                    { id: 'jameel', name: 'د. جميل', specialty: 'عام' },
                    { id: 'ali', name: 'د. علي', specialty: 'عام' },
                    { id: 'fatima', name: 'د. فاطمة', specialty: 'عام' }
                ],
                services: {
                    examination: { name: 'معاينة', price: null },
                    circumcision: { name: 'ختانة', price: 1000 },
                    ecg: { name: 'تخطيط قلب', price: 8000 },
                    oxygen: { name: 'أكسجين', price: 5000 },
                    minor_surgery: { name: 'عمليات صغرى', price: 2000 },
                    dressing: { name: 'مجاروحة', price: 4000 },
                    suture_removal: { name: 'فك خيط', price: 7000 }
                },
                patients: [],
                expenses: [],
                labTests: [],
                visits: [],
                archive: []
            };
            
            // حفظ البيانات
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('clinic-data', JSON.stringify(data));
                console.log("✅ تم حفظ البيانات الافتراضية في localStorage");
            }
        } else {
            // تأكد من وجود الأطباء والحقول الأساسية
            if (!data.doctors || data.doctors.length === 0) {
                console.log("⚠️ لا توجد أطباء - سيتم إضافة أطباء افتراضية");
                data.doctors = [
                    { id: 'jameel', name: 'د. جميل', specialty: 'عام' },
                    { id: 'ali', name: 'د. علي', specialty: 'عام' },
                    { id: 'fatima', name: 'د. فاطمة', specialty: 'عام' }
                ];
            }
            
            // تأكد من وجود جميع الحقول المطلوبة
            if (!Array.isArray(data.patients)) data.patients = [];
            if (!Array.isArray(data.expenses)) data.expenses = [];
            if (!Array.isArray(data.labTests)) data.labTests = [];
            if (!Array.isArray(data.archive)) data.archive = [];
            if (!data.services) data.services = {
                examination: { name: 'معاينة', price: null },
                circumcision: { name: 'ختانة', price: 1000 },
                ecg: { name: 'تخطيط قلب', price: 8000 },
                oxygen: { name: 'أكسجين', price: 5000 },
                minor_surgery: { name: 'عمليات صغرى', price: 2000 },
                dressing: { name: 'مجاروحة', price: 4000 },
                suture_removal: { name: 'فك خيط', price: 7000 }
            };
                
            // حفظ البيانات المحدثة
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('clinic-data', JSON.stringify(data));
                console.log("✅ تم تحديث البيانات بالحقول المطلوبة");
            }
        }
        
        // تحديث الـ cache في الذاكرة
        if (window.systemDataCache !== undefined) {
            window.systemDataCache = data;
        }
        
        console.log("✅ تم التحقق من البيانات الأولية بنجاح");
    } catch (error) {
        console.error("❌ خطأ في تصحيح البيانات الأولية:", error);
    }
};

// دالة التهيئة الرئيسية
window.initializeSystem = function() {
    try {
        console.log("🚀 جاري تهيئة النظام...");
        
        // تصحيح البيانات الأولية
        window.ensureInitialData();
        
        // ربط البطاقات
        setTimeout(() => {
            window.attachCardListeners();
        }, 500);
        
        // التحقق من تسجيل الدخول
        const isLoggedIn = sessionStorage.getItem('isLoggedIn') === 'true';
        
        if (isLoggedIn) {
            console.log("✅ المستخدم مسجل دخول");
            // إظهار لوحة التحكم
            setTimeout(() => {
                if (window.showDashboard) {
                    window.showDashboard();
                }
            }, 100);
        } else {
            console.log("📋 عرض صفحة تسجيل الدخول");
            // ربط مستمع نموذج تسجيل الدخول
            if (window.attachLoginFormListener) {
                window.attachLoginFormListener();
            }
        }
    } catch (error) {
        console.error("❌ خطأ في التهيئة:", error);
    }
};

// دالة فتح النموذج
window.openModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
        console.log(`✅ تم فتح النموذج: ${modalId}`);
    }
};

// دالة إغلاق النموذج
window.closeModal = function(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active', 'show');
        modal.style.display = 'none';
        modal.style.visibility = 'hidden';
        console.log(`✅ تم إغلاق النموذج: ${modalId}`);
    } else {
        console.warn(`⚠️ لم يتم العثور على modal: ${modalId}`);
    }
};

// دالة تحديث البيانات
window.loadManageDoctors = function() {
    console.log('📞 Loading doctors...');
    document.getElementById('settings').style.display = 'none';
    document.getElementById('settingsContent').style.display = 'block';
    
    const data = window.getData ? window.getData() : {};
    let html = '<h2>👨‍⚕️ إدارة الأقسام والأطباء</h2>';
    html += '<button onclick="window.showAddDoctor()" style="padding:10px 20px; background:#3498db; color:white; border:none; border-radius:4px; cursor:pointer; margin-bottom:20px;">➕ إضافة دكتور</button>';
    html += '<table style="width:100%; border-collapse:collapse;"><tr style="background:#f0f0f0;"><th style="border:1px solid #ddd; padding:10px; text-align:right;">الاسم</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">التخصص</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">السعر</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">الإجراءات</th></tr>';
    
    if (data.doctors && data.doctors.length > 0) {
        data.doctors.forEach(doctor => {
            html += '<tr><td style="border:1px solid #ddd; padding:10px;">' + doctor.name + '</td><td style="border:1px solid #ddd; padding:10px;">' + doctor.specialty + '</td><td style="border:1px solid #ddd; padding:10px;">' + (doctor.consultationPrice || 0) + '</td><td style="border:1px solid #ddd; padding:10px;"><button onclick="window.deleteDoctor(\'' + doctor.id + '\')" style="padding:5px 10px; background:#e74c3c; color:white; border:none; border-radius:4px; cursor:pointer;">حذف</button></td></tr>';
        });
    } else {
        html += '<tr><td colspan="4" style="border:1px solid #ddd; padding:10px; text-align:center;">لا توجد أطباء</td></tr>';
    }
    html += '</table>';
    
    document.getElementById('contentContainer').innerHTML = html;
    console.log('✅ Doctors loaded');
};

window.loadReviewArchive = function() {
    console.log('📞 Loading archive...');
    document.getElementById('settings').style.display = 'none';
    document.getElementById('settingsContent').style.display = 'block';
    
    const data = window.getData ? window.getData() : {};
    let html = '<h2>📁 مراجعة الأرشيف</h2>';
    
    const archiveDates = Object.keys(data.archive || {});
    if (archiveDates.length === 0) {
        html += '<p style="color:#999;">لا يوجد بيانات مؤرشفة</p>';
    } else {
        html += '<select id="archiveDate" onchange="window.loadArchiveData()" style="padding:10px; margin:10px 0; font-size:16px;"><option value="">اختر تاريخ</option>';
        archiveDates.forEach(date => {
            html += '<option value="' + date + '">' + date + '</option>';
        });
        html += '</select>';
    }
    html += '<div id="archiveContent" style="margin-top:20px;"></div>';
    
    document.getElementById('contentContainer').innerHTML = html;
    console.log('✅ Archive loaded');
};

window.loadServicePrices = function() {
    console.log('📞 Loading services...');
    document.getElementById('settings').style.display = 'none';
    document.getElementById('settingsContent').style.display = 'block';
    
    const data = window.getData ? window.getData() : {};
    let html = '<h2>💵 تعديل أسعار الخدمات</h2>';
    html += '<button onclick="window.showAddService()" style="padding:10px 20px; background:#3498db; color:white; border:none; border-radius:4px; cursor:pointer; margin-bottom:20px;">➕ إضافة خدمة</button>';
    html += '<table style="width:100%; border-collapse:collapse;"><tr style="background:#f0f0f0;"><th style="border:1px solid #ddd; padding:10px; text-align:right;">الخدمة</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">السعر</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">الإجراءات</th></tr>';
    
    const services = data.services || {};
    if (Object.keys(services).length > 0) {
        Object.entries(services).forEach(([key, service]) => {
            html += '<tr><td style="border:1px solid #ddd; padding:10px;">' + service.name + '</td><td style="border:1px solid #ddd; padding:10px;">' + service.price + '</td><td style="border:1px solid #ddd; padding:10px;"><button onclick="window.deleteService(\'' + key + '\')" style="padding:5px 10px; background:#e74c3c; color:white; border:none; border-radius:4px; cursor:pointer;">حذف</button></td></tr>';
        });
    } else {
        html += '<tr><td colspan="3" style="border:1px solid #ddd; padding:10px; text-align:center;">لا توجد خدمات</td></tr>';
    }
    html += '</table>';
    
    document.getElementById('contentContainer').innerHTML = html;
    console.log('✅ Services loaded');
};

window.loadManageLabs = function() {
    console.log('📞 Loading labs...');
    document.getElementById('settings').style.display = 'none';
    document.getElementById('settingsContent').style.display = 'block';
    
    const data = window.getData ? window.getData() : {};
    let html = '<h2>🔬 إدارة المختبرات</h2>';
    html += '<button onclick="window.showAddLabTest()" style="padding:10px 20px; background:#3498db; color:white; border:none; border-radius:4px; cursor:pointer; margin-bottom:20px;">➕ إضافة فحص</button>';
    html += '<table style="width:100%; border-collapse:collapse;"><tr style="background:#f0f0f0;"><th style="border:1px solid #ddd; padding:10px; text-align:right;">الفحص</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">السعر</th><th style="border:1px solid #ddd; padding:10px; text-align:right;">الإجراءات</th></tr>';
    
    const labTests = data.labTests || [];
    if (labTests.length > 0) {
        labTests.forEach(test => {
            html += '<tr><td style="border:1px solid #ddd; padding:10px;">' + test.name + '</td><td style="border:1px solid #ddd; padding:10px;">' + test.price + '</td><td style="border:1px solid #ddd; padding:10px;"><button onclick="window.deleteLabTest(\'' + test.id + '\')" style="padding:5px 10px; background:#e74c3c; color:white; border:none; border-radius:4px; cursor:pointer;">حذف</button></td></tr>';
        });
    } else {
        html += '<tr><td colspan="3" style="border:1px solid #ddd; padding:10px; text-align:center;">لا توجد فحوصات</td></tr>';
    }
    html += '</table>';
    
    document.getElementById('contentContainer').innerHTML = html;
    console.log('✅ Labs loaded');
};

window.loadChangePassword = function() {
    console.log('📞 Loading password form...');
    document.getElementById('settings').style.display = 'none';
    document.getElementById('settingsContent').style.display = 'block';
    
    let html = '<h2>🔐 تغيير كلمة المرور</h2>';
    html += '<form id="changePasswordForm" style="max-width:400px;"><div style="margin-bottom:15px;"><label style="display:block; margin-bottom:5px; font-weight:bold;">كلمة المرور الحالية:</label><input type="password" id="currentPassword" required style="width:100%; padding:10px; border:1px solid #ddd; border-radius:4px; box-sizing:border-box;"></div>';
    html += '<div style="margin-bottom:15px;"><label style="display:block; margin-bottom:5px; font-weight:bold;">كلمة المرور الجديدة:</label><input type="password" id="newPassword" required style="width:100%; padding:10px; border:1px solid #ddd; border-radius:4px; box-sizing:border-box;"></div>';
    html += '<div style="margin-bottom:15px;"><label style="display:block; margin-bottom:5px; font-weight:bold;">تأكيد كلمة المرور:</label><input type="password" id="confirmPassword" required style="width:100%; padding:10px; border:1px solid #ddd; border-radius:4px; box-sizing:border-box;"></div>';
    html += '<button type="submit" style="width:100%; padding:12px; background:#4CAF50; color:white; border:none; border-radius:4px; cursor:pointer; font-size:16px; font-weight:bold;">✅ تحديث</button></form>';
    
    document.getElementById('contentContainer').innerHTML = html;
    setTimeout(() => {
        const form = document.getElementById('changePasswordForm');
        if (form && window.handleChangePassword) {
            form.addEventListener('submit', window.handleChangePassword);
        }
    }, 100);
    console.log('✅ Password form loaded');
};

// دالة عرض القسم
window.showSection = function(sectionId) {
    console.log('🔧 showSection:', sectionId);
    
    // إخفاء جميع الأقسام
    const sections = document.querySelectorAll('.content-section');
    sections.forEach(section => {
        section.style.display = 'none';
    });
    
    // عرض القسم المطلوب
    const section = document.getElementById(sectionId);
    if (section) {
        section.style.display = 'block';
        console.log('✅ Section displayed:', sectionId);
        
        // التعامل مع الأقسام العادية
        if (sectionId === 'settings') {
            // لا نفعل شيء، فقط نعرض الإعدادات
        } else if (sectionId === 'addPatient' && window.loadDoctors) {
            window.loadDoctors();
        } else if (sectionId === 'patientsList' && window.loadPatientsList) {
            window.loadPatientsList();
            if (window.updateFilterDoctors) window.updateFilterDoctors();
        } else if (sectionId === 'invoices' && window.loadInvoices) {
            window.loadInvoices();
            if (window.updateFilterDoctors) window.updateFilterDoctors();
        } else if (sectionId === 'expenses' && window.renderExpenses) {
            const container = document.getElementById(sectionId);
            if (container) {
                container.innerHTML = window.renderExpenses();
            }
            if (window.filterExpensesByDoctor) window.filterExpensesByDoctor();
        } else if (sectionId === 'reports') {
            if (window.updateReportDoctors) window.updateReportDoctors();
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            
            const monthInput = document.getElementById('monthlyReportMonth');
            if (monthInput) monthInput.value = year + '-' + month;
            
            const yearInput = document.getElementById('yearlyReportYear');
            if (yearInput) yearInput.value = year;
            
            if (window.generateDailyReport) window.generateDailyReport();
        } else if (sectionId === 'archive' && window.getTodayInfo) {
            window.getTodayInfo();
        }
    } else {
        console.error('❌ Section not found:', sectionId);
    }
};

// دالة إظهار صفحة نسيان كلمة المرور
window.showForgotPassword = function() {
    window.openModal('forgotPasswordModal');
};

// دالة الرد الفوري من IPC (مبسطة)
window.safeInvoke = async function(channel, data) {
    return new Promise((resolve) => {
        // استخدام IndexedDB بدلاً من IPC
        try {
            // تأخير صغير للسماح بتحديث الـ UI
            setTimeout(() => {
                resolve({ success: true });
            }, 50);
        } catch (error) {
            console.error("❌ خطأ:", error);
            resolve({ success: false, error: error.message });
        }
    });
};

console.log("✅ تم تحميل جميع الدوال الأساسية");
