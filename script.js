/**
 * Script.js - نسخة مبسطة تستخدم IndexedDB (نمط synchronous)
 */

// كاش البيانات
let systemDataCache = null;

// جلب البيانات من IndexedDB (بدون async)
function getFastData() {
    // حمّل دائماً من localStorage لضمان البيانات الحالية
    // لا تعتمد على الـ cache - قد يكون قديماً
    if (typeof localStorage !== 'undefined') {
        try {
            const stored = localStorage.getItem('clinic-data');
            if (stored) {
                const freshData = JSON.parse(stored);
                systemDataCache = freshData;
                console.log("✅ تم تحميل البيانات الطازجة من localStorage");
                console.log("  📊 عدد المرضى غير المؤرشفين:", freshData.patients.filter(p => !p.isArchived).length);
                return freshData;
            }
        } catch (err) {
            console.error("❌ خطأ في تحميل localStorage:", err);
        }
    }
    
    // إذا فشل localStorage، حاول من clinicDB
    if (window.clinicDB && window.clinicDB.cache) {
        systemDataCache = JSON.parse(JSON.stringify(window.clinicDB.cache));
        console.log("✅ تم تحميل البيانات من clinicDB.cache");
        return systemDataCache;
    }
    
    // تأكد من وجود المصفوفات الأساسية
    if (!systemDataCache) {
        systemDataCache = {
            patients: [],
            doctors: [],
            services: {},
            labTests: [],
            expenses: [],
            visits: [],
            archive: []
        };
    }
    
    return systemDataCache || {};
}

// حفظ البيانات
function updateFastData(newData) {
    try {
        console.log("💾 جاري حفظ البيانات...", newData);
        
        // تأكد من وجود جميع الحقول المطلوبة
        if (!newData.patients) newData.patients = [];
        if (!newData.doctors) newData.doctors = [];
        if (!newData.expenses) newData.expenses = [];
        if (!newData.labTests) newData.labTests = [];
        if (!Array.isArray(newData.archive)) newData.archive = [];
        if (!newData.services) newData.services = {};
        
        systemDataCache = newData;
        
        // حفظ مباشرة في localStorage
        if (typeof localStorage !== 'undefined') {
            try {
                const jsonStr = JSON.stringify(newData);
                localStorage.setItem('clinic-data', jsonStr);
                console.log("✅ تم حفظ البيانات في localStorage بنجاح");
                
                // تحقق من أن البيانات تم حفظها فعلاً
                const verify = localStorage.getItem('clinic-data');
                if (verify) {
                    const verifyData = JSON.parse(verify);
                    console.log("✅ تم التحقق من البيانات المحفوظة:", verifyData);
                }
            } catch (e) {
                console.warn("⚠️ تحذير localStorage:", e);
            }
        }
        
        // حفظ أيضاً في clinicDB بشكل asynchronous
        if (window.clinicDB && window.clinicDB.saveData) {
            try {
                window.clinicDB.saveData(newData).catch(err => {
                    console.warn("⚠️ تحذير في IndexedDB:", err);
                });
            } catch (e) {
                console.warn("⚠️ تحذير في clinicDB:", e);
            }
        }
        console.log("✅ تم الحفظ بنجاح");
    } catch (err) {
        console.error("❌ خطأ في الحفظ:", err);
    }
}

// دالات مساعدة للتوافق مع الكود الجديد
function getData() {
    return getFastData();
}
window.getData = getData;

function saveData(data) {
    return updateFastData(data);
}
window.saveData = saveData;

window.getTodayDate = function() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

function getCurrentDateTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    
    return {
        date: `${year}-${month}-${day}`,
        time: `${hours}:${minutes}`,
        full: `${year}-${month}-${day} ${hours}:${minutes}`
    };
}

// ============================================
// دالة حساب توزيع الإيرادات حسب نوع الخدمة
// ============================================
window.calculateRevenueDistribution = function(service, doctorId) {
    /**
     * نظام التوزيع:
     * 1. خدمة عادية: 100% للدكتور المعاين
     * 2. فحص مختبر:
     *    - إذا الدكتور المعاين = د. جميل (الافتراضي): 50% جميل + 50% مختبر
     *    - إذا الدكتور المعاين ≠ د. جميل: 20% الدكتور + 30% جميل + 50% مختبر
     */
    
    const data = getData();
    const doctors = data.doctors || [];
    const jameelDoctor = doctors.find(d => d.name === 'د. جميل' || d.name === 'جميل' || d.id === 'jameel');
    const jameelId = jameelDoctor ? jameelDoctor.id : 'jameel';
    
    const servicePrice = service.price || 0;
    const distribution = {
        examining_doctor: 0,  // الدكتور المعاين
        jameel: 0,            // د. جميل
        lab: 0                // المختبر
    };
    
    if (service.isLab) {
        // خدمة مختبر - توزيع خاص
        if (doctorId === jameelId) {
            // الدكتور المعاين هو جميل
            distribution.jameel = servicePrice * 0.5;
            distribution.lab = servicePrice * 0.5;
        } else {
            // الدكتور المعاين ليس جميل
            distribution.examining_doctor = servicePrice * 0.2;
            distribution.jameel = servicePrice * 0.3;
            distribution.lab = servicePrice * 0.5;
        }
    } else {
        // خدمة عادية - 100% للدكتور المعاين
        distribution.examining_doctor = servicePrice;
    }
    
    return distribution;
};

// دالة لحساب إجمالي إيرادات دكتور معين من خدمات مريض
window.calculateDoctorRevenue = function(patient, doctorId) {
    if (!patient.services || patient.services.length === 0) {
        return 0;
    }
    
    return patient.services.reduce((total, service) => {
        const distribution = window.calculateRevenueDistribution(service, patient.doctorId || doctorId);
        return total + (distribution.examining_doctor || 0) + (distribution.jameel || 0);
    }, 0);
};

// تحديث الوقت والتاريخ
window.updateDateTime = function() {
    const now = new Date();
    const time = now.toLocaleTimeString('ar-SA');
    const date = now.toLocaleDateString('ar-SA');
    
    const timeEl = document.getElementById('currentTime');
    const dateEl = document.getElementById('currentDate');
    
    if (timeEl) timeEl.textContent = time;
    if (dateEl) dateEl.textContent = date;
};

// تحديث الوقت كل ثانية
setInterval(window.updateDateTime, 1000);
window.updateDateTime();

// ============================================
// تسجيل الدخول
// ============================================

function attachLoginFormListener() {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) {
        console.warn("⚠️ لم يتم العثور على نموذج تسجيل الدخول");
        return;
    }

    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const username = document.getElementById('username')?.value?.trim() || '';
        const password = document.getElementById('password')?.value || '';
        
        console.log("🔐 محاولة تسجيل دخول:", username);
        
        if (!username || !password) {
            alert('⚠️ يرجى إدخال اسم المستخدم وكلمة المرور');
            return;
        }
        
        try {
            // جلب بيانات النظام
            const systemData = getFastData();
            
            // استخدم القيم من البيانات المحمّلة
            const defaultUsername = systemData.username || 'حسين';
            const defaultPassword = systemData.password || '1234';
            
            console.log("📊 بيانات من قاعدة البيانات:");
            console.log("  - اسم المستخدم في النظام:", defaultUsername);
            console.log("  - المدخل من المستخدم:", username);
            
            // التحقق من البيانات
            const usernameMatch = username === defaultUsername;
            const passwordMatch = password === defaultPassword;
            
            console.log("🔍 نتائج المقارنة:");
            console.log("  - اسم المستخدم:", usernameMatch ? "✅ صحيح" : "❌ خاطئ");
            console.log("  - كلمة المرور:", passwordMatch ? "✅ صحيح" : "❌ خاطئ");
            
            if (usernameMatch && passwordMatch) {
                console.log("✅ بيانات صحيحة - جاري الدخول...");
                sessionStorage.setItem('isLoggedIn', 'true');
                sessionStorage.setItem('currentUser', defaultUsername || 'حسين');
                
                loginForm.reset();
                
                // دخول النظام
                setTimeout(() => {
                    window.showDashboard();
                }, 100);
            } else {
                console.error("❌ بيانات غير صحيحة");
                alert('❌ اسم المستخدم أو كلمة المرور غير صحيحة');
                document.getElementById('password').value = '';
                document.getElementById('username').value = '';
                document.getElementById('username').focus();
            }
        } catch (error) {
            console.error("❌ خطأ في تسجيل الدخول:", error);
            alert('❌ خطأ في الوصول لقاعدة البيانات');
        }
    });
    
    console.log("✅ تم تفعيل مستمع نموذج تسجيل الدخول");
}

// إظهار الداشبورد
window.showDashboard = function() {
    const loginPage = document.getElementById('loginPage');
    const dashboardPage = document.getElementById('dashboardPage');
    
    if (loginPage) {
        loginPage.style.display = 'none';
        loginPage.classList.remove('active');
    }
    if (dashboardPage) {
        dashboardPage.style.display = 'block';
        dashboardPage.classList.add('active');
    }
    
    console.log("✅ تم عرض الداشبورد");
    
    // تحميل البيانات الأساسية
    setTimeout(() => {
        window.loadDoctors();
        window.loadServices();
        window.loadPatientsList();
        window.updateFilterDoctors();
        window.updateReportDoctors();
    }, 100);
};

// تسجيل الخروج
window.logout = function() {
    if (confirm('هل تريد تسجيل الخروج؟')) {
        sessionStorage.clear();
        location.reload();
    }
};

// إعادة تهيئة النظام وحذف جميع البيانات
window.resetSystem = function() {
    try {
        // حذف localStorage
        localStorage.clear();
        
        // حذف sessionStorage
        sessionStorage.clear();
        
        console.log('✅ تم حذف جميع البيانات بنجاح');
        alert('✅ تم حذف جميع البيانات. سيتم إعادة تشغيل النظام...');
        
        // إعادة تحميل الصفحة
        location.reload();
    } catch (err) {
        console.error('❌ خطأ في حذف البيانات:', err);
        alert('❌ حدث خطأ: ' + err.message);
    }
};

// عرض نموذج نسيان كلمة المرور
window.showForgotPassword = function(e) {
    if (e) e.preventDefault();
    const modal = document.getElementById('forgotPasswordModal');
    if (modal) {
        modal.classList.add('active');
    }
};

// تبديل القائمة المنسدلة
window.toggleDropdown = function(element, e) {
    if (e) e.preventDefault();
    const submenu = element.nextElementSibling;
    if (submenu) {
        submenu.style.display = submenu.style.display === 'block' ? 'none' : 'block';
    }
};

// إظهار نموذج إضافة المصروف الجديد
window.showAddExpenseModal = function() {
    try {
        console.log("🔧 فتح نموذج إضافة المصروف...");
        
        // تنظيف النموذج
        const fields = [
            'expenseDescription',
            'expenseAmount',
            'expenseCategory',
            'expenseDoctorAdd',
            'expenseNotes'
        ];
        
        fields.forEach(fieldId => {
            const element = document.getElementById(fieldId);
            if (element) {
                if (fieldId === 'expenseCategory') {
                    element.value = 'other';
                } else if (fieldId === 'expenseAmount') {
                    element.value = '';
                } else {
                    element.value = '';
                }
                console.log(`✅ تم تنظيف حقل: ${fieldId}`);
            } else {
                console.warn(`⚠️ لم يتم العثور على حقل: ${fieldId}`);
            }
        });
        
        // تحديث قوائم الأطباء
        try {
            if (window.updateDoctorsInExpenseSelects) {
                window.updateDoctorsInExpenseSelects();
                console.log("✅ تم تحديث قائمة الأطباء");
            }
        } catch (err) {
            console.warn("⚠️ تحذير في تحديث قوائم الأطباء:", err);
        }
        
        // إظهار الـ modal
        const modal = document.getElementById('addExpenseModal');
        if (modal) {
            // إزالة style display والاعتماد على CSS
            modal.style.display = '';
            modal.classList.remove('hidden');
            modal.classList.add('show');
            
            console.log("✅ تم تعيين الـ modal للعرض");
            
            // تركيز على حقل الوصف
            setTimeout(() => {
                const descField = document.getElementById('expenseDescription');
                if (descField) {
                    descField.focus();
                    console.log("✅ تم تركيز على حقل البيان");
                }
            }, 100);
            
            console.log("✅ تم فتح نموذج إضافة المصروف بنجاح");
        } else {
            console.error("❌ لم يتم العثور على modal إضافة المصروف");
            alert('❌ خطأ: لم يتم العثور على نموذج الإضافة');
        }
    } catch (err) {
        console.error("❌ خطأ في فتح نموذج إضافة المصروف:", err);
        alert('❌ حدث خطأ في فتح نموذج إضافة المصروف: ' + err.message);
    }
};

// NOTE: `showSection` is defined later with full logic. This placeholder is kept
// to avoid accidental early calls before the full implementation loads.

// ============================================
// قائمة المرضى
// ============================================

window.loadPatientsList = function() {
    try {
        // تحميل مباشر من localStorage
        const rawData = localStorage.getItem('clinic-data');
        let allPatients = [];
        
        if (rawData) {
            const data = JSON.parse(rawData);
            allPatients = data.patients || [];
        }
        
        // تصفية مرضى اليوم فقط (غير مؤرشفين)
        const today = new Date().toDateString();
        const todayPatients = allPatients.filter(p => {
            const patientDate = new Date(p.createdAt).toDateString();
            return patientDate === today && !p.isArchived;
        });
        
        const archivedCount = allPatients.filter(p => p.isArchived).length;
        
        console.log("━━━━━━━━━━━━━━━━━━━━");
        console.log("📋 مرضى اليوم:", todayPatients.length);
        console.log("━━━━━━━━━━━━━━━━━━━━");
        
        renderPatientsList(todayPatients);
    } catch (err) {
        console.error("❌ خطأ في تحميل المرضى:", err);
        document.getElementById('patientsListContainer').innerHTML = '<p style="color: red;">خطأ في تحميل البيانات</p>';
    }
};

// ============================================
// إضافة خدمة
// ============================================

window.addService = function(patientId) {
    console.log("🔧 addService() called with patientId:", patientId);
    
    try {
        const data = getFastData();
        const patient = (data.patients || []).find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ لم يتم العثور على المريض');
            return false;
        }
        
        const services = data.services || {};
        const labTests = data.labTests || [];
        
        // حل قسري: تأكد من وجود خدمة المعاينة
        if (!services.examination) {
            services.examination = { name: 'معاينة', price: null };
            console.log("✅ تم إضافة خدمة المعاينة قسراً");
        }
        
        const modal = document.getElementById('serviceModal');
        const content = document.getElementById('serviceModalContent');
        
        console.log("📋 Modal element:", modal);
        console.log("📋 Modal content element:", content);
        console.log("📋 Services available:", services);
        
        let html = `
            <h3>المريض: ${patient.name}</h3>
            <div class="service-grid">
        `;
        
        // عرض خدمة المعاينة أولاً بشكل قسري
        html += `
            <div class="service-item" onclick="window.selectService('${patientId}', 'معاينة', 'doctor'); return false;">
                <div class="service-icon">👨‍⚕️</div>
                <strong>معاينة</strong>
                <div class="service-price">سعر الدكتور</div>
            </div>
        `;
        
        // عرض الخدمات المتاحة (ما عدا المعاينة)
        Object.entries(services).forEach(([id, service]) => {
            // تجاهل المعاينة لأننا أضفناها بالفعل
            if (service.name === 'معاينة') return;
            
            const priceDisplay = service.price === null || service.price === undefined 
                ? 'سعر الدكتور' 
                : `${service.price} ريال`;
            const priceValue = service.price === null || service.price === undefined 
                ? "'doctor'" 
                : service.price;
            html += `
                <div class="service-item" onclick="window.selectService('${patientId}', '${service.name}', ${priceValue}); return false;">
                    <div class="service-icon">💊</div>
                    <strong>${service.name}</strong>
                    <div class="service-price">${priceDisplay}</div>
                </div>
            `;
        });
        
        // خيار المختبر
        html += `
            <div class="service-item" onclick="window.selectLabTest('${patientId}'); return false;">
                <div class="service-icon">🔬</div>
                <strong>مختبر</strong>
                <div class="service-price">فحوصات مختبرية</div>
            </div>
        `;
        
        // خيار خدمة أخرى
        html += `
            <div class="service-item" onclick="window.selectOtherService('${patientId}'); return false;">
                <div class="service-icon">➕</div>
                <strong>أخرى</strong>
                <div class="service-price">خدمة مخصصة</div>
            </div>
        `;
        
        html += `</div>`;
        
        if (content) {
            content.innerHTML = html;
            console.log("✅ Content inserted into modal");
        }
        
        if (modal) {
            modal.classList.add('active');
            modal.classList.add('show');
            modal.style.display = 'flex';
            modal.style.visibility = 'visible';
            modal.style.zIndex = '9999';
            console.log("✅ Modal opened with classes:", modal.className);
            console.log("✅ Modal style:", {
                display: modal.style.display,
                visibility: modal.style.visibility,
                zIndex: modal.style.zIndex
            });
        } else {
            console.error("❌ Modal element not found!");
        }
        
        return false;
    } catch (err) {
        console.error('❌ خطأ:', err);
        alert('❌ حدث خطأ');
        return false;
    }
};

// اختيار خدمة
window.selectService = function(patientId, serviceName, price) {
    console.log("💊 selectService() called:", { patientId, serviceName, price });
    
    try {
        const data = getFastData();
        const patient = (data.patients || []).find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ لم يتم العثور على المريض');
            return false;
        }
        
        if (!patient.services) patient.services = [];
        
        // إذا كانت الخدمة من نوع "doctor" (معاينة)، استخدم سعر الدكتور
        let finalPrice = price;
        if (price === 'doctor' || price === 'doctor') {
            const doctor = (data.doctors || []).find(d => d.id === patient.doctorId);
            finalPrice = doctor ? doctor.consultationPrice : 0;
            console.log("💊 Using doctor consultation price:", finalPrice);
        }
        
        patient.services.push({
            id: Date.now().toString(),
            name: serviceName,
            price: finalPrice,
            type: 'regular',
            date: new Date().toLocaleDateString('ar-SA'),
            time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
        });
        
        updateFastData(data);
        console.log("✅ Data saved");
        
        // إغلاق الـ modal
        const modal = document.getElementById('serviceModal');
        if (modal) {
            modal.classList.remove('active');
        }
        
        alert('✅ تم إضافة الخدمة بنجاح');
        
        // إعادة تحميل القائمة
        window.loadPatientsList();
        
        return false;
    } catch (err) {
        console.error('❌ خطأ:', err);
        alert('❌ فشل في إضافة الخدمة');
        return false;
    }
};

// اختيار فحص مختبري
window.selectLabTest = function(patientId) {
    console.log("🧪 selectLabTest() called with patientId:", patientId);
    
    try {
        const data = getFastData();
        const patient = (data.patients || []).find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ لم يتم العثور على المريض');
            return false;
        }
        
        const labTests = data.labTests || [];
        const modal = document.getElementById('serviceModal');
        const content = document.getElementById('serviceModalContent');
        
        let html = `
            <h3>اختيار فحص مختبري</h3>
            <form id="labTestForm" onsubmit="return false;">
                <div class="form-group">
                    <label>نوع الفحص:</label>
                    <select id="labTestSelect" required style="padding: 10px; border: 1px solid #ccc; border-radius: 6px;">
                        <option value="">اختر الفحص</option>
        `;
        
        labTests.forEach(test => {
            html += `<option value="${test.id}|${test.name}|${test.price}">${test.name} - ${test.price} ريال</option>`;
        });
        
        html += `
                    </select>
                </div>
                <div class="form-group">
                    <label>ملاحظات:</label>
                    <textarea id="labNotes" rows="3" style="padding: 10px; border: 1px solid #ccc; border-radius: 6px; resize: vertical;"></textarea>
                </div>
                <button type="button" class="btn btn-primary" onclick="window._submitLabTest('${patientId}'); return false;">إضافة الفحص</button>
            </form>
        `;
        
        if (content) {
            content.innerHTML = html;
        }
        
        // فتح Modal
        if (modal) {
            modal.classList.add('active');
        }
        
        return false;
    } catch (err) {
        console.error('❌ خطأ:', err);
        alert('❌ حدث خطأ');
        return false;
    }
};

// submit lab test
window._submitLabTest = function(patientId) {
    const data = getFastData();
    const patient = (data.patients || []).find(p => p.id === patientId);
    
    if (!patient) return false;
    
    const testSelect = document.getElementById('labTestSelect');
    const testData = testSelect ? testSelect.value : '';
    const notes = document.getElementById('labNotes')?.value || '';
    
    if (!testData || testData.trim() === '') {
        alert('❌ اختر فحص');
        return false;
    }
    
    const [testId, testName, testPrice] = testData.split('|');
    
    if (!patient.services) patient.services = [];
    
    patient.services.push({
        id: Date.now().toString(),
        name: `مختبر - ${testName}`,
        price: parseFloat(testPrice),
        type: 'lab',
        notes: notes,
        isLab: true,
        date: new Date().toLocaleDateString('ar-SA'),
        time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
    });
    
    updateFastData(data);
    
    const modal = document.getElementById('serviceModal');
    if (modal) {
        modal.classList.remove('active');
    }
    
    alert('✅ تم إضافة الفحص بنجاح');
    window.loadPatientsList();
    
    return false;
};

// اختيار خدمة أخرى
window.selectOtherService = function(patientId) {
    console.log("➕ selectOtherService() called with patientId:", patientId);
    
    try {
        const data = getFastData();
        const patient = (data.patients || []).find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ لم يتم العثور على المريض');
            return false;
        }
        
        const modal = document.getElementById('serviceModal');
        const content = document.getElementById('serviceModalContent');
        
        let html = `
            <h3>إضافة خدمة أخرى</h3>
            <form id="otherServiceForm" onsubmit="return false;">
                <div class="form-group">
                    <label>اسم الخدمة:</label>
                    <input type="text" id="otherServiceName" required style="padding: 10px; border: 1px solid #ccc; border-radius: 6px;">
                </div>
                <div class="form-group">
                    <label>السعر:</label>
                    <input type="number" id="otherServicePrice" required min="0" style="padding: 10px; border: 1px solid #ccc; border-radius: 6px;">
                </div>
                <button type="button" class="btn btn-primary" onclick="window._submitOtherService('${patientId}'); return false;">إضافة الخدمة</button>
            </form>
        `;
        
        if (content) {
            content.innerHTML = html;
        }
        
        // فتح Modal
        if (modal) {
            modal.classList.add('active');
        }
        
        return false;
    } catch (err) {
        console.error('❌ خطأ:', err);
        alert('❌ حدث خطأ');
        return false;
    }
};

// submit other service
window._submitOtherService = function(patientId) {
    const data = getFastData();
    const patient = (data.patients || []).find(p => p.id === patientId);
    
    if (!patient) return false;
    
    const nameInput = document.getElementById('otherServiceName');
    const priceInput = document.getElementById('otherServicePrice');
    
    const name = nameInput ? nameInput.value.trim() : '';
    const price = priceInput ? parseFloat(priceInput.value) : NaN;
    
    if (!name || name === '' || isNaN(price) || price < 0) {
        alert('❌ أدخل اسم الخدمة والسعر بشكل صحيح');
        return false;
    }
    
    if (!patient.services) patient.services = [];
    
    patient.services.push({
        id: Date.now().toString(),
        name: name,
        price: price,
        type: 'regular',
        date: new Date().toLocaleDateString('ar-SA'),
        time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })
    });
    
    updateFastData(data);
    
    const modal = document.getElementById('serviceModal');
    if (modal) {
        modal.classList.remove('active');
    }
    
    alert('✅ تم إضافة الخدمة بنجاح');
    window.loadPatientsList();
    
    return false;
};

// حذف مريض
window.deletePatient = function(patientId) {
    if (!confirm('هل تريد حذف هذا المريض؟')) return false;
    
    try {
        const data = getFastData();
        data.patients = (data.patients || []).filter(p => p.id !== patientId);
        updateFastData(data);
        
        window.loadPatientsList();
        alert('✅ تم حذف المريض بنجاح');
    } catch (err) {
        console.error("❌ خطأ:", err);
        alert('❌ فشل في الحذف');
    }
    
    return false;
};

// تعديل مريض
window.editPatient = function(patientId) {
    console.log("✏️ editPatient called:", patientId);
    
    try {
        const data = getFastData();
        const patient = (data.patients || []).find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ لم يتم العثور على المريض');
            return false;
        }
        
        const modal = document.getElementById('serviceModal');
        const content = document.getElementById('serviceModalContent');
        
        let html = `
            <h3>تعديل بيانات المريض</h3>
            <form id="editPatientForm" onsubmit="return false;">
                <div class="form-group">
                    <label>الاسم:</label>
                    <input type="text" id="editPatientName" value="${patient.name}" required style="padding: 10px; border: 1px solid #ccc; border-radius: 6px;">
                </div>
                <div class="form-group">
                    <label>العمر:</label>
                    <input type="number" id="editPatientAge" value="${patient.age}" required style="padding: 10px; border: 1px solid #ccc; border-radius: 6px;">
                </div>
                <div class="form-group">
                    <label>رقم الجوال:</label>
                    <input type="tel" id="editPatientPhone" value="${patient.phone}" required style="padding: 10px; border: 1px solid #ccc; border-radius: 6px;">
                </div>
                <div class="form-group">
                    <label>الملاحظات:</label>
                    <textarea id="editPatientNotes" rows="3" style="padding: 10px; border: 1px solid #ccc; border-radius: 6px; resize: vertical;">${patient.notes || ''}</textarea>
                </div>
                <button type="button" class="btn btn-primary" onclick="window._submitEditPatient('${patientId}'); return false;">حفظ التعديلات</button>
            </form>
        `;
        
        if (content) {
            content.innerHTML = html;
            console.log("✅ Edit form inserted into modal");
        }
        
        if (modal) {
            modal.classList.add('active');
            modal.classList.add('show');
            modal.style.display = 'flex';
            modal.style.visibility = 'visible';
            modal.style.zIndex = '9999';
            console.log("✅ Edit modal opened");
        } else {
            console.error("❌ Edit modal element not found!");
        }
        
        return false;
    } catch (err) {
        console.error('❌ خطأ:', err);
        alert('❌ حدث خطأ');
        return false;
    }
};

// حفظ تعديلات المريض
window._submitEditPatient = function(patientId) {
    try {
        const data = getFastData();
        const patient = (data.patients || []).find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ لم يتم العثور على المريض');
            return false;
        }
        
        const nameInput = document.getElementById('editPatientName');
        const ageInput = document.getElementById('editPatientAge');
        const phoneInput = document.getElementById('editPatientPhone');
        const notesInput = document.getElementById('editPatientNotes');
        
        const name = nameInput ? nameInput.value.trim() : '';
        const ageStr = ageInput ? ageInput.value : '';
        const age = ageStr ? parseInt(ageStr) : 0;
        const phone = phoneInput ? phoneInput.value.trim() : '';
        const notes = notesInput ? notesInput.value : '';
        
        if (!name || ageStr === '' || !phone) {
            alert('❌ الرجاء ملء جميع الحقول المطلوبة (الاسم والعمر والجوال)');
            return false;
        }
        
        if (isNaN(age) || age < 0 || age > 150) {
            alert('❌ العمر يجب أن يكون رقماً بين 0 و 150');
            return false;
        }
        
        // تحديث بيانات المريض
        patient.name = name;
        patient.age = age;
        patient.phone = phone;
        patient.notes = notes;
        patient.updated_at = new Date().toISOString();
        
        updateFastData(data);
        
        const modal = document.getElementById('serviceModal');
        if (modal) {
            modal.classList.remove('active');
        }
        
        alert('✅ تم تحديث بيانات المريض بنجاح');
        window.loadPatientsList();
        
        return false;
    } catch (err) {
        console.error('❌ خطأ:', err);
        alert('❌ فشل في حفظ التعديلات: ' + err.message);
        return false;
    }
};

// ============================================
// إضافة مريض
// ============================================

window.addPatient = function() {
    const form = document.getElementById('addPatientForm');
    if (!form) {
        console.error("❌ لم يتم العثور على النموذج");
        return;
    }
    
    const formData = new FormData(form);
    const name = formData.get('patientName') || '';
    const age = formData.get('patientAge') || '';
    const phone = formData.get('patientPhone') || '';
    const doctorId = formData.get('patientDoctor') || '';
    const notes = formData.get('patientNotes') || '';
    
    if (!name || !doctorId) {
        alert('❌ يرجى إدخال اسم المريض واختيار الدكتور');
        return;
    }
    
    try {
        const data = getFastData();
        const patient = {
            id: 'patient_' + Date.now(),
            name: name,
            age: age,
            phone: phone,
            doctorId: doctorId,
            notes: notes,
            services: [],
            isArchived: false,
            createdAt: new Date().toISOString()
        };
        
        if (!data.patients) data.patients = [];
        data.patients.push(patient);
        
        updateFastData(data);
        
        form.reset();
        alert('✅ تم إضافة المريض بنجاح');
        window.loadPatientsList();
    } catch (err) {
        console.error("❌ خطأ:", err);
        alert('❌ فشل في إضافة المريض');
    }
};

// تحميل الأطباء
window.loadDoctors = function() {
    try {
        // قراءة البيانات مباشرة من localStorage بدلاً من الـ cache
        const rawData = localStorage.getItem('clinic-data');
        let data = {};
        
        if (rawData) {
            data = JSON.parse(rawData);
        } else {
            // إذا لم توجد بيانات، جرب getFastData
            data = getFastData();
        }
        
        const doctors = data.doctors || [];
        
        console.log("📋 تحميل الأطباء:", doctors.length);
        
        // تحديث جميع عناصر الـ select التي تحتوي على Doctor في id
        const doctorSelects = [
            'patientDoctor',      // في نموذج إضافة مريض
            'filterDoctor',       // في تصفية قائمة المرضى
            'invoiceDoctor'       // في الفواتير
        ];
        
        // البحث عن الدكتور الافتراضي
        const defaultDoctor = doctors.find(d => d.isDefault);
        
        doctorSelects.forEach(selectId => {
            const select = document.getElementById(selectId);
            if (select) {
                const currentValue = select.value;
                select.innerHTML = '<option value="">اختر الدكتور</option>' + 
                    doctors.map(d => 
                        `<option value="${d.id}">${d.name}</option>`
                    ).join('');
                
                // اختيار الدكتور الافتراضي تلقائياً في patientDoctor
                if (selectId === 'patientDoctor' && defaultDoctor) {
                    select.value = defaultDoctor.id;
                    console.log(`✅ تم اختيار الدكتور الافتراضي: ${defaultDoctor.name}`);
                } else {
                    select.value = currentValue;
                }
                console.log(`✅ تم تحديث select: ${selectId}`);
            }
        });
        
        console.log("✅ تم تحميل الأطباء بنجاح");
    } catch (err) {
        console.error("❌ خطأ في تحميل الأطباء:", err);
    }
};

// تحميل الخدمات والفحوصات
window.loadServices = function() {
    try {
        const data = getFastData();
        const services = data.services || {};
        const labTests = data.labTests || [];
        
        console.log("✅ تم تحميل الخدمات والفحوصات");
    } catch (err) {
        console.error("❌ خطأ في تحميل الخدمات:", err);
    }
};

// ============================================
// الفواتير
// ============================================

window.loadInvoices = function() {
    try {
        const data = getFastData();
        const patients = data.patients || [];
        const doctors = data.doctors || [];
        const doctorFilter = document.getElementById('invoiceDoctor')?.value || '';
        const container = document.getElementById('invoicesContainer');
        
        if (!container) return;
        
        // فلترة المرضى الذين لديهم خدمات ولم يتم أرشفتهم
        let patientsWithServices = patients.filter(p => !p.isArchived && p.services && p.services.length > 0);
        
        // تطبيق فلتر الدكتور
        if (doctorFilter) {
            patientsWithServices = patientsWithServices.filter(p => p.doctorId === doctorFilter);
        }
        
        if (patientsWithServices.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">🧾</div>
                    <h3>لا توجد فواتير</h3>
                </div>
            `;
            return;
        }
        
        let html = `
            <div class="card">
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>اسم المريض</th>
                                <th>الدكتور</th>
                                <th>الخدمات</th>
                                <th>المبلغ الإجمالي</th>
                                <th>الخصم</th>
                                <th>معاينة مجانية</th>
                                <th>المبلغ النهائي</th>
                                <th>الحالة</th>
                                <th>الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
        `;
        
        patientsWithServices.forEach(patient => {
            const doctor = doctors.find(d => d.id === patient.doctorId);
            const total = patient.services.reduce((sum, s) => sum + (s.price || 0), 0);
            const discount = patient.discount || 0;
            
            // حساب المعاينة المجانية
            let consultationDeduction = 0;
            if (patient.freeConsultation) {
                const consultationService = patient.services.find(s => s.name === 'معاينة');
                if (consultationService) {
                    consultationDeduction = consultationService.price;
                }
            }
            
            const final = total - discount - consultationDeduction;
            
            html += `
                <tr id="invoice_row_${patient.id}">
                    <td>${patient.name}</td>
                    <td>${doctor ? doctor.name : 'دكتور غير محدد'}</td>
                    <td>${patient.services.length} خدمة</td>
                    <td><strong>${total} ريال</strong></td>
                    <td>
                        <input type="number" 
                               id="discount_${patient.id}" 
                               value="${discount}" 
                               min="0" 
                               max="${total}"
                               style="width: 80px; padding: 5px; border: 1px solid #ddd; border-radius: 4px;"
                               onchange="updateDiscount('${patient.id}', this.value)">
                    </td>
                    <td>
                        <input type="checkbox" 
                               id="freeConsultation_${patient.id}" 
                               ${patient.freeConsultation ? 'checked' : ''}
                               onchange="toggleConsultationFee('${patient.id}')">
                    </td>
                    <td><strong id="final_${patient.id}" style="color: #007bff; font-size: 18px;">${final} ريال</strong></td>
                    <td>
                        <span class="badge ${patient.paid ? 'badge-success' : 'badge-warning'}">
                            ${patient.paid ? 'مدفوع ✓' : 'غير مدفوع'}
                        </span>
                    </td>
                    <td class="table-actions">
                        <button class="btn btn-primary btn-small" onclick="printInvoice('${patient.id}')">
                            🖨️ طباعة
                        </button>
                        <button class="btn btn-success btn-small" onclick="payInvoice('${patient.id}')" ${patient.paid ? 'disabled' : ''}>
                            💰 سداد
                        </button>
                    </td>
                </tr>
            `;
        });
        
        html += `
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        
        container.innerHTML = html;
        console.log("✅ تم تحميل الفواتير");
    } catch (err) {
        console.error("❌ خطأ في تحميل الفواتير:", err);
    }
};

// تحديث الخصم وتحديث السعر الفوري
window.updateDiscount = function(patientId, discount) {
    const data = getFastData();
    const patient = data.patients.find(p => p.id === patientId);
    
    if (patient) {
        patient.discount = parseFloat(discount) || 0;
        updateFastData(data);
        
        // تحديث السعر الفوري
        updateInvoiceTotal(patientId);
    }
};

// تبديل حالة المعاينة المجانية
window.toggleConsultationFee = function(patientId) {
    const data = getFastData();
    const patient = data.patients.find(p => p.id === patientId);
    
    if (!patient) return;
    
    patient.freeConsultation = !patient.freeConsultation;
    updateFastData(data);
    
    // تحديث السعر الفوري
    updateInvoiceTotal(patientId);
};

// تحديث المبلغ النهائي بشكل فوري
function updateInvoiceTotal(patientId) {
    const data = getFastData();
    const patient = data.patients.find(p => p.id === patientId);
    
    if (!patient) return;
    
    const total = patient.services.reduce((sum, s) => sum + (s.price || 0), 0);
    const discount = patient.discount || 0;
    
    // حساب المعاينة المجانية
    let consultationDeduction = 0;
    if (patient.freeConsultation) {
        const consultationService = patient.services.find(s => s.name === 'معاينة');
        if (consultationService) {
            consultationDeduction = consultationService.price;
        }
    }
    
    const final = total - discount - consultationDeduction;
    
    // تحديث الواجهة
    const finalElement = document.getElementById(`final_${patientId}`);
    if (finalElement) {
        finalElement.textContent = final + ' ريال';
    }
}

// طباعة الفاتورة
// ملاحظة: الصور (cli.jpg) يتم عرضها من نفس المجلد الجذر
window.printInvoice = function(patientId) {
    const data = getFastData();
    const patient = data.patients.find(p => p.id === patientId);
    
    if (!patient) return;
    
    const doctor = data.doctors.find(d => d.id === patient.doctorId);
    const total = patient.services.reduce((sum, s) => sum + s.price, 0);
    const discount = patient.discount || 0;
    
    // حساب المعاينة المجانية
    let consultationDeduction = 0;
    if (patient.freeConsultation) {
        const consultationService = patient.services.find(s => s.name === 'معاينة');
        if (consultationService) {
            consultationDeduction = consultationService.price;
        }
    }
    
    const final = total - discount - consultationDeduction;
    
    // إنشاء نافذة طباعة
    const printWindow = window.open('', '', 'height=600,width=800');
    const today = new Date();
    const patientDisplayId = patient.id || 'N/A';
    const finalPaid = final;
    const totalRequired = final;
    const serviceNames = patient.services.map(s => s.name).join(' + ');
    
    const printContent = `
        <div id="invoiceContainer" style="width: 180mm; margin: 0 auto; padding: 15px; direction: rtl; font-family: 'Arial', sans-serif; border: 2px solid #2C5F7C; border-radius: 15px; background: #fff; box-sizing: border-box; position: relative; overflow: hidden;">
            
            <!-- صورة خلفية شفافة كعلامة مائية -->
            <img src="cli.jpg" alt="شعار العيادة" style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 220px; opacity: 0.05; pointer-events: none; z-index: 0;">

            <table style="width: 100%; border-bottom: 2px solid #2C5F7C; padding-bottom: 10px; margin-bottom: 15px; position: relative; z-index: 1;">
                <tr>
                    <td style="width: 35%; text-align: right; vertical-align: top;">
                        <h2 style="margin: 0; color: #2C5F7C; font-size: 16px; font-weight: bold;">عيادة د/ جميل الخالدي</h2>
                        <p style="margin: 2px 0; font-size: 10px; color: #555;">صنعاء - شملان - ضلاع همدان - أمام مستشفى مـ 22 ـايو</p>
                        <p style="margin: 0; font-size: 10px; color: #555;">تلفون: 771090590</p>
                    </td>
                    <td style="width: 30%; text-align: center;">
                        <!-- شعار العيادة في رأس الطباعة -->
                        <img src="cli.jpg" alt="شعار د/ جميل الخالدي" id="logoInHeader" style="width: 65px; height: 65px; display: block; margin: 0 auto 5px; border-radius: 50%; object-fit: cover; border: 2px solid #2C5F7C;">
                        <span style="border: 1px solid #2C5F7C; color: #2C5F7C; padding: 2px 12px; border-radius: 10px; font-size: 12px; font-weight: bold;">سند قبض نقدي</span>
                    </td>
                    <td style="width: 35%; text-align: left; vertical-align: top; direction: ltr;">
                        <h2 style="margin: 0; color: #2C5F7C; font-size: 14px; font-weight: bold;">Dr. Jamil Al-Khalidi Clinic</h2>
                        <p style="margin: 2px 0; font-size: 10px; color: #555;">Sana'a - Shamlan - Dhulae hamdan</p>
                        <p style="margin: 2px 0; font-size: 10px; color: #555;">TEL: 771090590</p>
                    </td>
                </tr>
            </table>

            <table style="width: 100%; background: #f4f7f9; border-radius: 8px; margin-bottom: 15px; font-size: 12px; border: 1px solid #e0e0e0; position: relative; z-index: 1;">
                <tr>
                    <td style="padding: 6px 10px;"><b>رقم السند:</b> <span style="color: #c0392b;">${Math.floor(1000 + Math.random() * 9000)}</span></td>
                    <td style="padding: 6px 10px; text-align: center;"><b>التاريخ:</b> ${new Date().toLocaleDateString('ar-EG')}</td>
                    <td style="padding: 6px 10px; text-align: left;"><b>رقم المريض:</b> ${patientDisplayId}</td>
                </tr>
            </table>

            <div style="padding: 5px 10px; line-height: 2.8; font-size: 14px; position: relative; z-index: 1;">
                <div style="border-bottom: 1.5px dashed #999; margin-bottom: 5px;">
                    <b style="color: #2C5F7C;">استلمنا من:</b> <span style="margin-right: 10px; font-size: 15px;">${patient.name}</span>
                    <span style="float: left;"><b>العمر:</b> ${patient.age} سنة</span>
                </div>
                <div style="border-bottom: 1.5px dashed #999; margin-bottom: 5px;">
                    <b style="color: #2C5F7C;">مبلغاً وقدره:</b> <span style="margin-right: 10px; font-weight: bold;">${finalPaid.toFixed(0)} ريال يمني فقط لا غير.</span>
                </div>
                <div style="border-bottom: 1.5px dashed #999; margin-bottom: 5px;">
                    <b style="color: #2C5F7C;">وذلك مقابل:</b> <span style="margin-right: 10px;">${serviceNames}</span>
                </div>
            </div>

            <table style="width: 100%; border-collapse: separate; border-spacing: 50px 0; margin: 15px 0; text-align: center; position: relative; z-index: 1;">
                <tr>
                    <td style="width: 40%;">
                        <div style="font-size: 11px; color: #666; margin-bottom: 3px;">المبلغ المطلوب</div>
                        <div style="border: 1.5px solid #2C5F7C; border-radius: 8px; padding: 5px; font-size: 16px; font-weight: bold; color: #2C5F7C;">${totalRequired.toFixed(0)}</div>
                    </td>
                    <td style="width: 40%;">
                        <div style="font-size: 11px; color: #27ae60; font-weight: bold; margin-bottom: 3px;">المبلغ المستلم</div>
                        <div style="border: 2px solid #27ae60; background: #f0fff4; border-radius: 8px; padding: 5px; font-size: 18px; font-weight: bold; color: #1e8449;">${finalPaid.toFixed(0)}</div>
                    </td>
                </tr>
            </table>

            <table style="width: 100%; margin-top: 10px; position: relative; z-index: 1;">
                <tr>
                    <td style="width: 60%; vertical-align: top;">
                        <div style="font-size: 10px; color: #c0392b; line-height: 1.8; border-right: 2.5px solid #c0392b; padding-right: 10px;">
                            <div>• يرجى عرض العلاج على الطبيب قبل الاستعمال</div>
                            <div>• المراجعة لمدة أسبوع فقط من تاريخ السند</div>
                            <div>• يجب إحضار السند والروشتة عند المراجعة</div>
                        </div>
                    </td>
                    <td style="width: 40%; text-align: center; vertical-align: bottom;">
                        <div style="border-top: 1.5px solid #333; width: 120px; margin: 0 auto; padding-top: 5px; font-size: 12px; font-weight: bold;">توقيع المحاسب</div>
                    </td>
                </tr>
            </table>
        </div>
    `;
    
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
};

// ============================================
// طباعة تقرير المختبر
// ============================================
window.printLabReport = function() {
    try {
        const period = document.getElementById('labReportPeriod').value;
        const rawData = localStorage.getItem('clinic-data');
        
        if (!rawData) {
            alert('❌ لا توجد بيانات');
            return;
        }
        
        const data = JSON.parse(rawData);
        const patients = data.patients || [];
        const labSummary = {};
        let totalLabShare = 0;
        
        // تصفية المرضى حسب الفترة
        let filteredPatients = patients;
        const today = new Date();
        
        if (period === 'today') {
            const todayStr = today.toLocaleDateString('ar-EG');
            filteredPatients = patients.filter(p => {
                const patientDate = new Date(p.createdAt || today).toLocaleDateString('ar-EG');
                return patientDate === todayStr && !p.isArchived;
            });
        } else if (period === 'month') {
            const currentMonth = today.getMonth();
            const currentYear = today.getFullYear();
            filteredPatients = patients.filter(p => {
                const pDate = new Date(p.createdAt || today);
                return pDate.getMonth() === currentMonth && pDate.getFullYear() === currentYear;
            });
        } else if (period === 'year') {
            const currentYear = today.getFullYear();
            filteredPatients = patients.filter(p => {
                const pDate = new Date(p.createdAt || today);
                return pDate.getFullYear() === currentYear;
            });
        }
        
        // جمع خدمات المختبر
        filteredPatients.forEach(patient => {
            if (!patient.services) return;
            
            patient.services.forEach(service => {
                const isLabService = service.type === 'lab' || service.isLab === true || 
                    (service.name && (service.name.includes('فحص') || service.name.includes('تحليل') || 
                                      service.name.includes('أشعة') || service.name.includes('عينة')));
                
                if (isLabService) {
                    const labShare = service.price * 0.5; // 50% للمختبر
                    totalLabShare += labShare;
                    
                    if (!labSummary[service.name]) {
                        labSummary[service.name] = { count: 0, totalLabShare: 0 };
                    }
                    labSummary[service.name].count += 1;
                    labSummary[service.name].totalLabShare += labShare;
                }
            });
        });
        
        // بناء الجدول
        let tableRows = '';
        Object.keys(labSummary).sort().forEach(serviceName => {
            const summary = labSummary[serviceName];
            tableRows += `
                <tr>
                    <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${serviceName}</td>
                    <td style="padding: 12px; border: 1px solid #ddd; text-align: center;">${summary.count}</td>
                    <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${summary.totalLabShare.toFixed(2)} ريال</td>
                </tr>
            `;
        });
        
        // تحديد فترة الطباعة
        let periodText = 'الكل';
        if (period === 'today') periodText = 'اليوم';
        else if (period === 'month') periodText = 'الشهر الحالي';
        else if (period === 'year') periodText = 'السنة الحالية';
        
        // البيانات الثنائية للشعار (Base64)
        const logoBase64 = 'data:image/jpeg;base64,/9j/4QBYRXhpZgAATU0AKgAAAAgAAgESAAMAAAABAAEAAIdpAAQAAAABAAAAJgAAAAAAA6ABAAMAAAABAAEAAKACAAQAAAABAAADKKADAAQAAAABAAACeAAAAAD/3QAEAAD/7gAOQWRvYmUAZMAAAAAB/8IAEQgBPAGUAwARAAERAQIRAv/bAMUABAYGBAUEAgQDAgMEBQMCAwUEBAUEAgwMDAwMAg4MDAwMDAsODg4MDAwCDg4ODAwODg4ODg4ODg4ODg4ODQ0NCQECBgYEBAMOBQUEDg4ODgkUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUAgQGBgYGBgkLDAkGCAkGBRQNDg4OFBQUDRQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/xAELAAEAAgIDAQAAAAAAAAAAAAAAAQcFBgIECAMBAQACAwEBAAAAAAAAAAAAAAABBQMEBgIHEAACAgIABQQBAwUBAAAAAAADBAECAAUQERITIBQhQFAwFTFBIiMlNYAGEQACAQIBBQkHDwoFBQAAAAABAgMABBEFEiAhcRMiIzFBUYHR8DJAUGGRodIGEBQkMDNCUmKCoqOxweE0Q1Nyg5KTsuLyNVRjgNNkdbO0wxIBAAIBAgQFBAMBAQAAAAAAAQARITFBIFFhcRBAgZGhULHR8DDB4fGAEwABAgMGAwYFAwUBAAAAAAABAAIDESAQEiExQFAEMDITIkFRYXEUQnKAgSMkM0NSYGKRcP/aAAwDAAABEAIQAAABv8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAhEA6GPNrGrZYLW3eljzwns+8WYz6Wz7ddmcurKRMgAAAAAAAAAAAAAAAABBxhpGlb1xW9Dq+laPMpgmPXnu+sXcza3Dz77nvDvljR2JYUfY9eQAAAAAAAAAAAAAAABBCNe196maPr9e1LGZgnk87lv029WNLte3Wd/wB4pIOJhNfb1/Ft7Hs6Oaya0pAAAAAAAAAAAAAAAERFd197T1J13Dz7EQ26wprguOVzebUJTEpAgQHGUnIAAAAAAAAAAAAAAA4xFaVvQ1FSdZITMxbFzylm2nPcwAAAAAAAAAAAAAAAAAAAARDSNO2o7ne2JehFzX3G2DvUiXJIAAAAAAAAAAAAAAAAAAAEQxvjN5z5r6B1cWwQLPt+Yti35jkkAAAAAAAAAAAAAAAAAAAADjEUrSdfoVZfphM5rY0PRXScF9JiQAAIJQTBIBBJAJAAAAAAAAAAAADE4s/m3mPokePSYJvPoeI3bdqQABx8kxrdlr6zb6nHJ42Ks2dpptzlHqIj45fGp9DoYjfwdrXzbVz+9ldLLPqZAAAAAAAAAAAKsqujqmm6pBLJ5tP0l0/z76SAAQx2XzR/b1WqX2hkZx/Haw9fe1tgq9m7fmPTYuy16f8AqPL9Hdxd6v2owZ+rgzWBx1ta3G2X1kAAAAAAAAAAB555zutc1bR5gWRbc3cFxyszIAHwmPO/a6WVxebi5fcy2rk4+vOk9FXU39L5v6+/Hw3MWaqtq4vl3T7FT7sQ1y116e7HT2Sm3Li5LZekgAAAAAAAAA+Xn15f5X6N8/OVAXb0PFb3vU8gAiFXW3nTLXF6A5TN9EggnVbvQoX61yeQw+/Qvxrsu9p5ZkmUMbnjz72GO8uSy7FrJkAAAAAAAABCMV4z+auT+kckCD0N03AbHsaMyAiA85X+W5anFtGsmQCHGIqHvKLY6nb3zmrOZACPKr7X31p9W1VYkgAAAAAAAAINdxbPnjlfokgg9G9P8/zmfSmQA4Q8w3G96dp9HmTIBDijH5vHfxe+UJmQBENZzZK12tu8K/QmQAAAAAAAAEGDxbPnLlfosoEHobpuA2PY0ZkAOJ5p2bf0trVEkggmEQ0ax8b1oewAIBrvrNWmXfu3BVSAAAAAAAAAQdPxk8xcp9JkQF23/Fb3vU0+pAEFCReXLNRlmKQDA+vWZ8+aSs9m8avWkSAHFGgxYdFks2auUgAAAAAAAACIeZ+Z+hY/BtoJWVbc1b1ty8+gAg0HHYY7xms7PU8gcUVbFpt06dHY7v0P6oe7OPnIBCJUTqdHcO1QZWccgAAAAAAAAAFIUfYaLW3qCWWz6fpDpfnvP1IA4zHCPVDVvT2tu0ey5dMRCg6Xstmy6mM9+stOpsmfU3PbrAhExqeHe0zFY29uUMxEpAAAAAAAAAA0jStaM53uJBExe/Q8RuW7VTBICDHectP1/RYvFsfQnH7yGOMNX2Nu9Jxuq19vn96t72XXzeXW7vvF0ceWnNLo7ssOZ+8wAAAAAAAAAAB8onzdzP0DGYNxBMZ/Zr/Q3ScHzJkAIgQCa3rOg7/vBVnLdt6B7X5rwie7mwTEpjq+clR13Q2zY8/3fWOQAAAAAAAAAADijQ9C6pPn+0mSAtW55W0rXnOUgAAB8YnjEVFy/bXF1PE85QRDHYs1c6d1Z9hQ9r15AAAAAAAAAAAAhHEomh7XT6+5QTCYu2+4ze9+nmESkAEBA06rvNwsqSfRDX8G3g8W1vW3VcpTIAAAAAAAAAAAADo+Mnn3ne6w2vvI9I8z6i37vkrHsqBKYSkACD5eZ+k+flHrWNff7vvDn82pymQAAAAAAAAAAAAAOKMbiz0Hzvc4bBuokR6bpvUtvXXKZbLrzCZIJCIREdaPeO85cfj2Mj7wZnNrckgAAAAAAAAAAAAACDp+MlL0nX6VXXUyQS5z43iwpN7sKXaNqt7frxABisWxqGnaavgsbKsef2LY0pAAAAAAAAAAAAAAABERxTpWlbVRVdRhNPekTIIeoyWTW7mXBw8sfj3IebLtuds2x576z45TIAAAAAAAAAAAAAAAAHGXHy1TWstIr7rVtOyxGDc+XjIOXvzksmpsu3oblu027b9R2fXiUgAAAAAAAAAAAAAAAAAQEBEj5efXweh9Uff14IJTBMgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//aAAgBAAABBQL/AJGIZcMX2qFctuYz9YYz9YZyNxbKbdO2DbTN9T+2H2aocNsHj5+8+EBYvnpH5yVXYwbGxV1AXBVXVGN3lJxZNlstmM/tU34c6SAAAAAAAAAAApbwVV1RjzlJxZNlstmM/tU3uaDX40AAAAAAAAAAAA3noxhBKIhKIhKIAAAAAAAAAAAFgDQAAAcDxZJkD0AAAAAAAAAAAAADxOAAAABxsYAAUzAG4CgAAAAAAAAABBvHFhZfSI5UAAAADzaGqgFQAAAH//aAAgBAgMBBQL7Xx+xj5cIrWzWDVRPzBoQhFVViYl+TxP4C7Jz0aP3Th+wgQjTx5jXx5jZi7Rj5cHT2Zvi7Ri7LDdlKxddKYY9G3aKxbXvNRl+mO2XBqO6d+E6L3m9dFKVaB6bkWBw1KxELuO2Dd3OokRKwbgBnKxHJZgM+n//aAAgBAQABBQL7R7zVfV8q+VfV9qmDtRcArxqxV1ykVNwQdsxICLr1NwlXW1SaVKWyF0qQ2akBtjjKkN20mQzoA204A4m1o25xoaJnbTgKGiQ5AY9y7B67B6MKI2gAuQgRXL4d6+HiIse3VPXjYMXVgFxZDa1YK81BzbHQmRA9joZhwnRS1jIYwV5ivNWYfCC8dO7qtZXmmgMa6JdRc51rIz2IOD2lrYjRKT4jYIdFiRLREe1B4eIjdR4+NjeipgTnXR40Q4hhOBBTnBkNzi91AJa6d4OwdpfCgdNTcGuxdVAeoz676mlP0xyoHTV8teLTWMzpjlQ3oq8KyO5rvChvTzj0a89VrOQKcrJ8jx0787Rg6s4HOhx7wP6X9PNoMxQcANQ4TbQ0zFWakV3l3lMs1TWZK3rK0AkARh9ITFfZj+xNUV10Ixj1YEjuT2AxLVwxF1rJ1JZqr3tBXb5zJ78T2AwEGy4gboR9Y68N1Hs1Q/SpwIrJdEEyI0SBDJKQjsQLMkSNlLjHUgEawyBoRBx/9oACAECAgE/If8AyF7R06S3rPxGf8mbBolzxjL+k1czD/ZNg9cAFGJ8+NhuRiEts0Iyy3bt5nmGvWIZE+ipYwc5snV8dd4oapjnObJ7RnHtjmU8OhFUS0PzTW0HPX6G+tOSBUADbgvggnk+mdNGkMEPBTK4xOQzd+m5VlVMYDxcF40jrYv00gN2CQ2n48d07/j6dkZyO3BnNxFtfP6Z82Y8LdkZ3N8RV1Qs3VgSAIOOy31b9S/8AAAAAAAAA//aAAgBAwIBPyH/AMhX42f8AG8xX42f+TN//Z';
        
        // إنشاء نافذة الطباعة
        const printWindow = window.open('', '', 'height=700,width=1000');
        const printContent = `
            <!DOCTYPE html>
            <html dir="rtl">
            <head>
                <meta charset="utf-8">
                <style>
                    * { margin: 0; padding: 0; box-sizing: border-box; }
                    body { font-family: Arial, sans-serif; direction: rtl; background: #f5f5f5; }
                    .container { 
                        width: 210mm; 
                        height: 297mm;
                        margin: 10px auto; 
                        padding: 20px; 
                        background: white;
                        position: relative;
                        overflow: hidden;
                        border: 2px solid #2C5F7C;
                        box-shadow: 0 0 10px rgba(0,0,0,0.1);
                        page-break-after: always;
                    }
                    .watermark {
                        position: absolute;
                        top: 50%;
                        left: 50%;
                        transform: translate(-50%, -50%);
                        width: 300px;
                        height: 300px;
                        opacity: 0.08;
                        z-index: 0;
                        object-fit: contain;
                    }
                    .content { position: relative; z-index: 1; }
                    .header-table { 
                        width: 100%; 
                        border-bottom: 3px solid #2C5F7C;
                        margin-bottom: 20px;
                        padding-bottom: 15px;
                    }
                    .header-table td { 
                        padding: 10px; 
                        vertical-align: top;
                        border: 1px solid #ddd;
                    }
                    .header-left { 
                        width: 35%; 
                        text-align: right;
                    }
                    .header-center { 
                        width: 30%; 
                        text-align: center;
                    }
                    .header-right { 
                        width: 35%; 
                        text-align: left;
                        direction: ltr;
                    }
                    .header-left h2,
                    .header-right h2 { 
                        color: #2C5F7C; 
                        font-size: 16px; 
                        margin-bottom: 5px;
                        font-weight: bold;
                    }
                    .header-left p,
                    .header-right p { 
                        font-size: 11px; 
                        color: #555;
                        margin: 2px 0;
                    }
                    .logo-img {
                        width: 70px;
                        height: 70px;
                        margin: 0 auto 10px;
                        background-image: url('${logoBase64}');
                        background-size: contain;
                        background-repeat: no-repeat;
                        background-position: center;
                    }
                    .badge {
                        border: 3px solid #2C5F7C;
                        color: #2C5F7C;
                        padding: 5px 15px;
                        border-radius: 8px;
                        font-size: 16px;
                        font-weight: bold;
                        display: inline-block;
                    }
                    .info-table {
                        width: 100%;
                        background: #f0f4f8;
                        border: 2px solid #2C5F7C;
                        margin-bottom: 20px;
                        border-radius: 5px;
                        overflow: hidden;
                    }
                    .info-table td {
                        padding: 10px 12px;
                        font-size: 12px;
                        border-right: 1px solid #ddd;
                    }
                    .info-table td:last-child {
                        border-right: none;
                    }
                    .info-table b {
                        color: #2C5F7C;
                        font-weight: bold;
                    }
                    .title {
                        text-align: center;
                        color: #2C5F7C;
                        font-size: 18px;
                        font-weight: bold;
                        margin: 20px 0;
                        padding: 10px;
                        border-top: 2px solid #2C5F7C;
                        border-bottom: 2px solid #2C5F7C;
                    }
                    .data-table {
                        width: 100%;
                        border-collapse: collapse;
                        margin: 15px 0;
                        background: white;
                        border: 2px solid #2C5F7C;
                    }
                    .data-table thead tr {
                        background: #2C5F7C;
                        color: white;
                    }
                    .data-table th,
                    .data-table td {
                        padding: 12px;
                        border: 1px solid #2C5F7C;
                        text-align: right;
                    }
                    .data-table th {
                        font-weight: bold;
                        font-size: 13px;
                        border: 1px solid #2C5F7C;
                    }
                    .data-table td {
                        font-size: 12px;
                    }
                    .data-table tbody tr:nth-child(even) {
                        background: #f9f9f9;
                    }
                    .data-table tbody tr:hover {
                        background: #f0f4f8;
                    }
                    .data-table tfoot tr {
                        background: #e8f0f6;
                        font-weight: bold;
                        border-top: 2px solid #2C5F7C;
                    }
                    .total-cell {
                        color: #2C5F7C;
                        font-size: 14px;
                        font-weight: bold;
                    }
                    .footer {
                        margin-top: 30px;
                        display: table;
                        width: 100%;
                        border-top: 2px solid #2C5F7C;
                        padding-top: 20px;
                    }
                    .footer-left {
                        display: table-cell;
                        width: 60%;
                        vertical-align: bottom;
                    }
                    .footer-right {
                        display: table-cell;
                        width: 40%;
                        text-align: center;
                    }
                    .notes {
                        font-size: 11px;
                        color: #2C5F7C;
                        line-height: 1.8;
                        border-right: 3px solid #2C5F7C;
                        padding-right: 10px;
                    }
                    .signature {
                        border-top: 2px solid #333;
                        padding-top: 8px;
                        font-size: 12px;
                        font-weight: bold;
                        width: 120px;
                        margin: 0 auto;
                    }
                    @media print {
                        body { margin: 0; padding: 0; background: white; }
                        .container { 
                            width: 100%; 
                            height: auto; 
                            margin: 0; 
                            padding: 20px; 
                            border: 2px solid #2C5F7C;
                            box-shadow: none;
                            page-break-after: always;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <img src="cli.jpg" class="watermark" />
                    
                    <div class="content">
                        <!-- رأس الصفحة -->
                        <table class="header-table">
                            <tr>
                                <td class="header-left">
                                    <h2>عيادة د/ جميل الخالدي</h2>
                                    <p>صنعاء - شملان - ضلاع همدان</p>
                                    <p>أمام مستشفى مـ 22 ـايو</p>
                                    <p>تلفون: 771090590</p>
                                </td>
                                <td class="header-center">
                                    <img src="cli.jpg" id="logoInHeader" style="width: 65px; height: auto; display: block; margin: 0 auto 5px;">
                                    <div class="badge">📊 تقرير المختبر</div>
                                </td>
                                <td class="header-right">
                                    <h2>Dr. Jamil Al-Khalidi Clinic</h2>
                                    <p>Sana'a - Shamlan</p>
                                    <p>Dhulae hamdan</p>
                                    <p>TEL: 771090590</p>
                                </td>
                            </tr>
                        </table>

                        <!-- معلومات التقرير -->
                        <table class="info-table">
                            <tr>
                                <td><b>رقم التقرير:</b> <span style="color: #2C5F7C;">${Math.floor(1000 + Math.random() * 9000)}</span></td>
                                <td><b>التاريخ:</b> ${new Date().toLocaleDateString('ar-EG')}</td>
                                <td><b>الفترة:</b> ${periodText}</td>
                            </tr>
                        </table>

                        <!-- العنوان -->
                        <div class="title">ملخص الفحوصات المختبرية</div>

                        <!-- الجدول الرئيسي -->
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>الفحص (اسم الخدمة)</th>
                                    <th style="text-align: center;">عدد الفحوصات</th>
                                    <th>المبلغ (50%)</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows || '<tr><td colspan="3" style="text-align: center; padding: 30px; color: #999;">لا توجد فحوصات مختبرية</td></tr>'}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="2" style="text-align: left;">المجموع الكلي:</td>
                                    <td class="total-cell">${totalLabShare.toFixed(2)} ريال</td>
                                </tr>
                            </tfoot>
                        </table>

                        <!-- توقيع المحاسب -->
                        <div style="margin-top: 50px; text-align: center;">
                            <div style="border-top: 2px solid #333; width: 150px; margin: 0 auto 5px; padding-top: 15px; font-size: 12px; font-weight: bold;">توقيع المحاسب</div>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;
        
        printWindow.document.write(printContent);
        printWindow.document.close();
        setTimeout(() => printWindow.print(), 500);
        
    } catch (err) {
        console.error("❌ خطأ في طباعة تقرير المختبر:", err);
        alert('❌ حدث خطأ عند الطباعة');
    }
};

// سداد الفاتورة
window.payInvoice = function(patientId) {
    if (!confirm('هل تم سداد الفاتورة؟')) return;
    
    const data = getFastData();
    const patient = data.patients.find(p => p.id === patientId);
    
    if (patient) {
        patient.paid = true;
        patient.paymentDate = new Date().toISOString();
        updateFastData(data);
        window.loadInvoices();
        alert('✅ تم تسجيل السداد بنجاح');
    }
};

// دالة تصفية الفواتير حسب الدكتور
window.loadInvoicesSync = function() {
    window.loadInvoices();
};

// ============================================
// التهيئة
// ============================================

// دالة التهيئة الرئيسية
window.initializeSystem = function() {
    try {
        console.log("🚀 جاري تهيئة النظام...");
        
        // تأكد من وجود الدكتور الافتراضي
        const data = window.getData();
        const hasDefaultDoctor = data.doctors && data.doctors.some(d => d.id === 'doc_default');
        
        if (!hasDefaultDoctor) {
            console.log("⚠️ الدكتور الافتراضي مفقود. جاري استرجاعه...");
            if (!data.doctors) data.doctors = [];
            
            const defaultDoctor = {
                id: "doc_default",
                name: "د/ جميل الخالدي",
                specialty: "عام",
                consultationPrice: 100,
                isDefault: true
            };
            
            data.doctors.unshift(defaultDoctor);
            window.saveData(data);
            console.log("✅ تم استرجاع الدكتور الافتراضي");
        }
        
        // التحقق من تسجيل الدخول
        const isLoggedIn = sessionStorage.getItem('isLoggedIn') === 'true';
        
        if (isLoggedIn) {
            console.log("✅ المستخدم مسجل دخول");
            // إظهار لوحة التحكم
            setTimeout(() => {
                window.showDashboard();
                window.loadPatientsList();
                window.loadDoctors();
                window.loadServices();
                window.updateFilterDoctors();
                window.updateDoctorsInExpenseSelects();
            }, 100);
        } else {
            console.log("📋 عرض صفحة تسجيل الدخول");
            // ربط مستمع نموذج تسجيل الدخول
            if (window.attachLoginFormListener) {
                attachLoginFormListener();
            }
        }
    } catch (error) {
        console.error("❌ خطأ في التهيئة:", error);
    }
};

// استدعاء التهيئة عند تحميل الصفحة
// ملاحظة: initializeSystem يتم استدعاؤه من onload في body
// وليس من DOMContentLoaded لتجنب التضارب

// ============================================
// دوال البحث والتصفية
// ============================================

window.closePatientsList = function() {
    // مسح البحث
    const searchInput = document.getElementById('patientSearch');
    if (searchInput) {
        searchInput.value = '';
    }
    // مسح القائمة الحالية
    const container = document.getElementById('patientsListContainer');
    if (container) {
        container.innerHTML = '';
    }
    // تحميل مرضى اليوم من جديد
    window.loadPatientsList();
};

// إغلاق نتائج البحث
window.closeSearchResults = function() {
    const container = document.getElementById('searchResultsContainer');
    if (container) {
        container.innerHTML = '';
    }
    const searchInput = document.getElementById('patientSearch');
    if (searchInput) {
        searchInput.value = '';
    }
    document.getElementById('searchResults').style.display = 'none';
};

// عرض نتائج البحث
function renderSearchResults(patients) {
    const container = document.getElementById('searchResultsContainer');
    if (!container) return;
    
    if (!patients || patients.length === 0) {
        container.innerHTML = '<p class="empty-state">لا توجد نتائج</p>';
        return;
    }
    
    // تجميع المرضى حسب الدكتور
    const byDoctor = {};
    patients.forEach(p => {
        if (!byDoctor[p.doctorId]) byDoctor[p.doctorId] = [];
        byDoctor[p.doctorId].push(p);
    });
    
    const data = getFastData();
    const doctors = data.doctors || [];
    
    let html = '';
    Object.entries(byDoctor).forEach(([doctorId, doctorPatients]) => {
        const doctor = doctors.find(d => d.id === doctorId);
        html += `
            <div class="doctor-section">
                <h3>${doctor ? doctor.name : 'دكتور غير محدد'}</h3>
                <div class="patients-grid">
        `;
        
        doctorPatients.forEach(patient => {
            const servicesCount = (patient.services || []).length;
            const totalPrice = patient.services?.reduce((s, svc) => s + (svc.price || 0), 0) || 0;
            const archivedBadge = patient.isArchived ? '<span style="background-color: #95a5a6; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px; margin-right: 5px;">🔒 مؤرشف</span>' : '';
            
            html += `
                <div class="patient-card" data-patient-id="${patient.id}">
                    <div class="card-header">
                        <h4>${patient.name}</h4>
                        ${archivedBadge}
                        <span class="age-badge">${patient.age} سنة</span>
                    </div>
                    <div class="card-body">
                        <p>📱 ${patient.phone || 'غير محدد'}</p>
                        <p>🏥 الخدمات: <strong>${servicesCount}</strong></p>
                        <p>💰 المجموع: <strong>${totalPrice} ريال</strong></p>
                    </div>
                    <div class="card-actions">
                        <button class="btn btn-sm btn-info btn-view-details" onclick="window.showPatientDetails('${patient.id}')">👁️ بيانات</button>
                        <button class="btn btn-sm btn-primary btn-add-service">➕ خدمة</button>
                        <button class="btn btn-sm btn-warning btn-edit-patient">✏️ تعديل</button>
                        <button class="btn btn-sm btn-danger btn-delete-patient">🗑️ حذف</button>
                    </div>
                </div>
            `;
        });
        
        html += `</div></div>`;
    });
    
    container.innerHTML = html;
    
    // إضافة event listeners
    document.querySelectorAll('#searchResultsContainer .btn-add-service').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.closest('.patient-card').getAttribute('data-patient-id');
            window.addService(patientId);
        });
    });
    
    document.querySelectorAll('#searchResultsContainer .btn-edit-patient').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.closest('.patient-card').getAttribute('data-patient-id');
            window.editPatient(patientId);
        });
    });
    
    document.querySelectorAll('#searchResultsContainer .btn-delete-patient').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.closest('.patient-card').getAttribute('data-patient-id');
            window.deletePatient(patientId);
        });
    });
}

window.searchPatient = function() {
    const searchInput = document.getElementById('patientSearch');
    const searchTerm = (searchInput?.value?.toLowerCase() || '').trim();
    
    if (!searchTerm) {
        window.closeSearchResults();
        return;
    }
    
    try {
        // عرض قسم البحث
        window.showSection('searchResults');
        
        const data = getFastData();
        
        // البحث يشمل جميع المرضى بما فيهم المؤرشفين
        const patients = (data.patients || []).filter(p =>
            p.name.toLowerCase().includes(searchTerm)
        );
        
        if (patients.length === 1) {
            // إذا وجدنا مريض واحد فقط، اعرض تفاصيله الكاملة
            window.showPatientDetails(patients[0].id);
        } else if (patients.length === 0) {
            alert('❌ لم يتم العثور على مريض بهذا الاسم');
        } else {
            // اعرض النتائج في القسم المنفصل
            renderSearchResults(patients);
        }
    } catch (err) {
        alert('❌ خطأ: ' + err.message);
    }
};

// عرض تفاصيل المريض الكاملة
window.showPatientDetails = function(patientId) {
    try {
        const data = getFastData();
        const patient = data.patients?.find(p => p.id === patientId);
        
        if (!patient) {
            alert('❌ المريض غير موجود');
            return;
        }
        
        const doctor = data.doctors?.find(d => d.id === patient.doctorId);
        const doctorName = doctor?.name || 'غير محدد';
        
        // حساب آخر زيارة
        const lastVisit = patient.services && patient.services.length > 0 
            ? patient.services[patient.services.length - 1].date 
            : 'لا توجد زيارات';
        
        // عرض البيانات في modal
        const modalContent = document.getElementById('serviceModalContent');
        if (!modalContent) {
            alert('❌ خطأ في النموذج');
            return;
        }
        
        let servicesHtml = '';
        if (patient.services && patient.services.length > 0) {
            servicesHtml = `
                <div style="margin: 20px 0;">
                    <h3>📋 سجل الخدمات والزيارات</h3>
                    <table style="width: 100%; border-collapse: collapse; margin: 10px 0;">
                        <thead>
                            <tr style="background-color: #3498db; color: white;">
                                <th style="padding: 10px; border: 1px solid #ddd;">التاريخ</th>
                                <th style="padding: 10px; border: 1px solid #ddd;">الخدمة</th>
                                <th style="padding: 10px; border: 1px solid #ddd;">السعر</th>
                                <th style="padding: 10px; border: 1px solid #ddd;">الحالة</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            
            patient.services.forEach(service => {
                const serviceName = service.serviceName || service.name || 'خدمة مجهولة';
                const price = service.price || '0';
                const status = service.paid ? '✅ مدفوع' : '⏳ معلق';
                
                servicesHtml += `
                    <tr style="background-color: ${patient.services.indexOf(service) % 2 === 0 ? '#f8f9fa' : 'white'};">
                        <td style="padding: 10px; border: 1px solid #ddd;">${service.date}</td>
                        <td style="padding: 10px; border: 1px solid #ddd;">${serviceName}</td>
                        <td style="padding: 10px; border: 1px solid #ddd;">${price} ريال</td>
                        <td style="padding: 10px; border: 1px solid #ddd;">${status}</td>
                    </tr>
                `;
            });
            
            servicesHtml += `
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            servicesHtml = '<p style="color: #e74c3c;">❌ لا توجد خدمات مسجلة</p>';
        }
        
        modalContent.innerHTML = `
            <div class="modal-header">
                <h2>👤 بيانات المريض</h2>
                <button class="close-btn" onclick="closeModal('serviceModal')">&times;</button>
            </div>
            
            <div style="padding: 20px;">
                <!-- معلومات المريض الأساسية -->
                <div style="background-color: #ecf0f1; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
                    <h3 style="margin-top: 0;">📌 المعلومات الأساسية</h3>
                    <table style="width: 100%; border-collapse: collapse;">
                        <tr style="border-bottom: 1px solid #bdc3c7;">
                            <td style="padding: 10px; font-weight: bold; width: 30%;">الاسم:</td>
                            <td style="padding: 10px;">${patient.name}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #bdc3c7;">
                            <td style="padding: 10px; font-weight: bold;">رقم الهاتف:</td>
                            <td style="padding: 10px;">${patient.phone || '-'}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #bdc3c7;">
                            <td style="padding: 10px; font-weight: bold;">العمر/السن:</td>
                            <td style="padding: 10px;">${patient.age || '-'}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #bdc3c7;">
                            <td style="padding: 10px; font-weight: bold;">الدكتور المعاين:</td>
                            <td style="padding: 10px;">${doctorName}</td>
                        </tr>
                        <tr style="border-bottom: 1px solid #bdc3c7;">
                            <td style="padding: 10px; font-weight: bold;">آخر زيارة:</td>
                            <td style="padding: 10px;">${lastVisit}</td>
                        </tr>
                        <tr>
                            <td style="padding: 10px; font-weight: bold;">الحالة:</td>
                            <td style="padding: 10px;">
                                ${patient.isArchived ? '🔒 مؤرشف' : '✅ نشط'}
                            </td>
                        </tr>
                    </table>
                </div>
                
                ${servicesHtml}
                
                <!-- ملخص الخدمات -->
                ${patient.services && patient.services.length > 0 ? `
                    <div style="background-color: #d5f4e6; padding: 15px; border-radius: 8px; margin-top: 20px;">
                        <h3 style="margin-top: 0;">📊 ملخص الخدمات</h3>
                        <p><strong>إجمالي الزيارات:</strong> ${patient.services.length}</p>
                        <p><strong>إجمالي المبلغ:</strong> ${patient.services.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0).toFixed(2)} ريال</p>
                    </div>
                ` : ''}
                
                <div style="margin-top: 20px;">
                    <button class="btn btn-secondary" onclick="closeModal('serviceModal')" style="width: 100%; padding: 10px;">إغلاق</button>
                </div>
            </div>
        `;
        
        const modal = document.getElementById('serviceModal');
        if (modal) {
            modal.style.display = 'flex';
            modal.classList.add('show');
            modal.classList.add('active');
        }
        
    } catch (err) {
        console.error("❌ خطأ في عرض بيانات المريض:", err);
        alert('❌ خطأ: ' + err.message);
    }
};

window.filterPatients = function() {
    const doctorId = document.getElementById('filterDoctor')?.value || '';
    
    try {
        const data = getFastData();
        let patients = data.patients || [];
        
        // تصفية مرضى اليوم فقط (غير مؤرشفين)
        const today = new Date().toDateString();
        patients = patients.filter(p => {
            const patientDate = new Date(p.createdAt).toDateString();
            const isToday = patientDate === today && !p.isArchived;
            
            // إذا تم اختيار دكتور محدد، صفي حسب الدكتور
            if (doctorId) {
                return isToday && p.doctorId === doctorId;
            }
            return isToday;
        });
        
        renderPatientsList(patients);
    } catch (err) {
        console.error("❌ خطأ في التصفية:", err);
    }
};

// تحديث قائمة الأطباء في التصفية
window.updateFilterDoctors = function() {
    try {
        const data = getFastData();
        const doctors = data.doctors || [];
        const filterSelect = document.getElementById('filterDoctor');
        const invoiceSelect = document.getElementById('invoiceDoctor');
        
        // تحديث select قائمة المرضى
        if (filterSelect) {
            const currentValue = filterSelect.value;
            filterSelect.innerHTML = '<option value="">جميع الأطباء</option>' + 
                doctors.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
            filterSelect.value = currentValue;
        }
        
        // تحديث select الفواتير
        if (invoiceSelect) {
            const currentValue = invoiceSelect.value;
            invoiceSelect.innerHTML = '<option value="">جميع الأطباء</option>' + 
                doctors.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
            invoiceSelect.value = currentValue;
        }
    } catch (err) {
        console.error("❌ خطأ في تحديث الأطباء:", err);
    }
};

// تحديث قوائم الأطباء في نماذج المصروفات
window.updateDoctorsInExpenseSelects = function() {
    try {
        const data = getFastData();
        const doctors = data.doctors || [];
        const doctorsOptions = '<option value="">عام</option>' + 
            doctors.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
        
        const expenseDoctor = document.getElementById('expenseDoctor');
        const expenseDoctorAdd = document.getElementById('expenseDoctorAdd');
        const editExpenseDoctorId = document.getElementById('editExpenseDoctorId');
        
        if (expenseDoctor) {
            const currentValue = expenseDoctor.value;
            expenseDoctor.innerHTML = '<option value="">جميع الأطباء</option>' + 
                doctors.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
            expenseDoctor.value = currentValue;
        }
        
        if (expenseDoctorAdd) {
            const currentValue = expenseDoctorAdd.value;
            expenseDoctorAdd.innerHTML = doctorsOptions;
            expenseDoctorAdd.value = currentValue;
        }
        
        if (editExpenseDoctorId) {
            const currentValue = editExpenseDoctorId.value;
            editExpenseDoctorId.innerHTML = doctorsOptions;
            editExpenseDoctorId.value = currentValue;
        }
    } catch (err) {
        console.error("❌ خطأ في تحديث قوائم الأطباء:", err);
    }
};

// دالة مساعدة لعرض قائمة المرضى
function renderPatientsList(patients, isFromSearch = false) {
    const container = document.getElementById('patientsListContainer');
    if (!container) return;
    
    // لا نصفي المرضى المؤرشفين - اعرضهم جميعاً
    if (!patients || patients.length === 0) {
        container.innerHTML = '<p class="empty-state">لا توجد مرضى</p>';
        return;
    }
    
    // تجميع المرضى حسب الدكتور
    const byDoctor = {};
    patients.forEach(p => {
        if (!byDoctor[p.doctorId]) byDoctor[p.doctorId] = [];
        byDoctor[p.doctorId].push(p);
    });
    
    const data = getFastData();
    const doctors = data.doctors || [];
    
    let html = '';
    Object.entries(byDoctor).forEach(([doctorId, doctorPatients]) => {
        const doctor = doctors.find(d => d.id === doctorId);
        html += `
            <div class="doctor-section">
                <h3>${doctor ? doctor.name : 'دكتور غير محدد'}</h3>
                <div class="patients-grid">
        `;
        
        doctorPatients.forEach(patient => {
            const servicesCount = (patient.services || []).length;
            const totalPrice = patient.services?.reduce((s, svc) => s + (svc.price || 0), 0) || 0;
            const archivedBadge = patient.isArchived ? '<span style="background-color: #95a5a6; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px; margin-right: 5px;">🔒 مؤرشف</span>' : '';
            
            // عرض زر البيانات فقط عند البحث
            const detailsButton = isFromSearch ? `<button class="btn btn-sm btn-info btn-view-details" onclick="window.showPatientDetails('${patient.id}')">👁️ بيانات</button>` : '';
            
            html += `
                <div class="patient-card" data-patient-id="${patient.id}">
                    <div class="card-header">
                        <h4>${patient.name}</h4>
                        ${archivedBadge}
                        <span class="age-badge">${patient.age} سنة</span>
                    </div>
                    <div class="card-body">
                        <p>📱 ${patient.phone || 'غير محدد'}</p>
                        <p>🏥 الخدمات: <strong>${servicesCount}</strong></p>
                        <p>💰 المجموع: <strong>${totalPrice} ريال</strong></p>
                    </div>
                    <div class="card-actions">
                        ${detailsButton}
                        <button class="btn btn-sm btn-primary btn-add-service">➕ خدمة</button>
                        <button class="btn btn-sm btn-warning btn-edit-patient">✏️ تعديل</button>
                        <button class="btn btn-sm btn-danger btn-delete-patient">🗑️ حذف</button>
                    </div>
                </div>
            `;
        });
        
        html += `</div></div>`;
    });
    
    container.innerHTML = html;
    
    // إضافة event listeners للأزرار
    document.querySelectorAll('.btn-add-service').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.closest('.patient-card').getAttribute('data-patient-id');
            window.addService(patientId);
        });
    });
    
    document.querySelectorAll('.btn-edit-patient').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.closest('.patient-card').getAttribute('data-patient-id');
            window.editPatient(patientId);
        });
    });
    
    document.querySelectorAll('.btn-delete-patient').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.closest('.patient-card').getAttribute('data-patient-id');
            window.deletePatient(patientId);
        });
    });
}

// ============================================
// ============================================
// نظام المصروفات المتقدم
// ============================================

// عرض قائمة المصروفات
window.renderExpenses = function() {
    console.log("🔄 تم استدعاء renderExpenses");
    
    const data = getData();
    console.log("📊 البيانات المحمّلة:", data);
    
    const today = window.getTodayDate();
    const doctorsOptions = (data.doctors || [])
        .map(doc => `<option value="${doc.id}">${doc.name}</option>`)
        .join('');
    
    console.log("👨‍⚕️ عدد الأطباء:", data.doctors ? data.doctors.length : 0);
    
    return `
        <div class="content-header">
            <h1>إدارة المصروفات</h1>
            <p>تسجيل ومتابعة مصروفات المركز الطبي</p>
        </div>
        <div class="card">
            <div class="form-group">
                <label>تصفية حسب الدكتور:</label>
                <select id="expenseDoctor" onchange="filterExpensesByDoctor()">
                    <option value="">الكل</option>
                    ${doctorsOptions}
                </select>
            </div>
            <button class="btn btn-success" onclick="showAddExpense()">
                ➕ إضافة مصروف جديد
            </button>
        </div>
        <div id="expensesContent"></div>
    `;
};

// تصفية المصروفات حسب الدكتور
window.filterExpensesByDoctor = function() {
    console.log("🔍 جاري تصفية المصروفات...");
    
    const data = getData();
    const expenses = data.expenses || [];
    const doctors = data.doctors || [];
    const doctorFilter = document.getElementById('expenseDoctor')?.value || '';
    
    console.log("💾 عدد المصروفات الكلي:", expenses.length);
    console.log("👨‍⚕️ الدكتور المختار:", doctorFilter || "الكل");
    
    let filteredExpenses = expenses.filter(e => !e.isArchived);
    
    if (doctorFilter) {
        filteredExpenses = filteredExpenses.filter(e => e.doctorId === doctorFilter);
    }
    
    const total = filteredExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const container = document.getElementById('expensesContent');
    
    console.log("📋 المصروفات المصفاة:", filteredExpenses.length);
    console.log("💰 الإجمالي:", total);
    console.log("📦 حاوية العرض:", container);
    
    if (!container) {
        console.error("❌ لم يتم العثور على #expensesContent");
        return;
    }
    
    if (filteredExpenses.length === 0) {
        container.innerHTML = `
            <div class="card">
                <div class="empty-state">
                    <div class="empty-state-icon">💸</div>
                    <h3>لا توجد مصروفات</h3>
                    <p>قم بإضافة مصروف جديد للبدء</p>
                </div>
            </div>
        `;
        return;
    }
    
    let html = `
        <div class="card">
            <div class="table-container">
                <table class="expenses-table">
                    <thead>
                        <tr>
                            <th>البيان</th>
                            <th>الدكتور</th>
                            <th>المبلغ</th>
                            <th>التاريخ</th>
                            <th>الوقت</th>
                            <th>الملاحظات</th>
                            <th>الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
    `;
    
    filteredExpenses.forEach(expense => {
        const doctor = doctors.find(d => d.id === expense.doctorId);
        const doctorName = doctor ? doctor.name : 'عام';
        const notes = expense.notes || '-';
        
        html += `
            <tr>
                <td><strong>${expense.name}</strong></td>
                <td>${doctorName}</td>
                <td><strong style="color: #e74c3c;">${expense.amount} ر.س</strong></td>
                <td>${expense.date}</td>
                <td>${expense.time}</td>
                <td>${notes}</td>
                <td class="table-actions">
                    <button class="btn btn-small btn-warning" onclick="editExpense('${expense.id}')">
                        ✏️
                    </button>
                    <button class="btn btn-small btn-danger" onclick="deleteExpense('${expense.id}')">
                        🗑️
                    </button>
                </td>
            </tr>
        `;
    });
    
    html += `
                    </tbody>
                    <tfoot>
                        <tr style="background-color: #f8f9fa; font-weight: bold;">
                            <td colspan="2">الإجمالي</td>
                            <td colspan="5" style="color: #e74c3c; font-size: 16px;">${total} ر.س</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
};

// إضافة مصروف جديد
window.showAddExpense = function() {
    console.log("✅ تم استدعاء showAddExpense");
    
    const data = getData();
    const { date, time } = getCurrentDateTime();
    const doctorsOptions = (data.doctors || [])
        .map(doc => `<option value="${doc.id}">${doc.name}</option>`)
        .join('');
    
    const modalContent = document.getElementById('serviceModalContent');
    console.log("🔍 البحث عن serviceModalContent:", modalContent);
    
    if (!modalContent) {
        console.error("❌ لم يتم العثور على serviceModalContent");
        return;
    }
    
    modalContent.innerHTML = `
        <div class="modal-header">
            <h2>إضافة مصروف جديد</h2>
            <button class="close-btn" onclick="closeModal('serviceModal')">&times;</button>
        </div>
        <form id="addExpenseForm" onsubmit="saveNewExpense(event)">
            <div class="form-group">
                <label>البيان</label>
                <input type="text" id="expenseName" placeholder="مثال: فواتير الكهرباء">
            </div>
            
            <div class="form-group">
                <label>المبلغ (ريال)</label>
                <input type="number" id="expenseAmount" placeholder="0" step="0.01">
            </div>
            
            <div class="form-group">
                <label>الدكتور</label>
                <select id="expenseDoctorId">
                    <option value="">عام</option>
                    ${doctorsOptions}
                </select>
            </div>
            
            <div class="form-group">
                <label>التاريخ</label>
                <input type="date" id="expenseDate" value="${date}">
            </div>
            
            <div class="form-group">
                <label>الوقت</label>
                <input type="time" id="expenseTime" value="${time}">
            </div>
            
            <div class="form-group">
                <label>الملاحظات</label>
                <textarea id="expenseNotes" placeholder="أضف ملاحظات إضافية..." rows="3"></textarea>
            </div>
            
            <div class="modal-footer">
                <button type="submit" class="btn btn-success">✅ حفظ</button>
                <button type="button" class="btn btn-secondary" onclick="closeModal('serviceModal')">❌ إلغاء</button>
            </div>
        </form>
    `;
    
    const modal = document.getElementById('serviceModal');
    console.log("🔍 البحث عن serviceModal:", modal);
    
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('show');
        modal.classList.add('active');
        console.log("✅ تم فتح النموذج");
    } else {
        console.error("❌ لم يتم العثور على serviceModal");
    }
};

// حفظ مصروف جديد
window.saveNewExpense = function(e) {
    try {
        e.preventDefault();
        
        console.log('🚀 saveNewExpense استُدعيت');
        console.log('📋 Form target:', e.target);
        
        // الحصول على قيم الفورم مباشرة من الفورم نفسه
        const form = e.target;
        const formElements = form.elements;
        
        const name = (formElements.expenseName?.value || '').trim();
        const amountValue = formElements.expenseAmount?.value;
        const doctorId = (formElements.expenseDoctorId?.value || '').trim();
        const date = formElements.expenseDate?.value;
        const time = formElements.expenseTime?.value;
        const notes = (formElements.expenseNotes?.value || '').trim();
        
        console.log('✍️ القيم من الفورم:');
        console.log('  - name:', name);
        console.log('  - amountValue:', amountValue);
        console.log('  - doctorId:', doctorId);
        console.log('  - date:', date);
        console.log('  - time:', time);
        
        // معالجة المبلغ
        let amount = 0;
        if (amountValue !== null && amountValue !== undefined && amountValue !== '') {
            const parsed = parseFloat(amountValue);
            console.log('  - amount parsed:', parsed);
            amount = isNaN(parsed) ? 0 : parsed;
        }
        
        console.log('  - amount (final):', amount);
        
        // اسم افتراضي
        const finalName = (name && name !== '') ? name : 'مصروف بدون بيان';
        const finalDate = date || window.getTodayDate();
        const finalTime = time || new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        
        console.log('✨ القيم النهائية:');
        console.log('  - finalName:', finalName);
        console.log('  - amount:', amount);
        console.log('  - finalDate:', finalDate);
        
        const data = getData();
        
        const newExpense = {
            id: 'exp_' + Date.now(),
            name: finalName,
            amount: Math.abs(amount),
            doctorId: doctorId,
            date: finalDate,
            time: finalTime,
            notes: notes,
            isArchived: false,
            createdAt: new Date().toISOString()
        };
        
        console.log('💾 المصروف النهائي:', newExpense);
        
        if (!data.expenses) data.expenses = [];
        data.expenses.push(newExpense);
        
        console.log('✅ تم إضافة المصروف. الإجمالي الآن:', data.expenses.length);
        saveData(data);
        
        // إغلاق النموذج وتحديث العرض
        setTimeout(() => {
            closeModal('serviceModal');
            filterExpensesByDoctor();
            alert('✅ تم إضافة المصروف بنجاح: ' + finalName);
        }, 100);
        
    } catch (err) {
        console.error('❌ خطأ في حفظ المصروف:', err);
        alert('❌ خطأ: ' + err.message);
    }
};

// تعديل مصروف
window.editExpense = function(expenseId) {
    const data = getData();
    const expense = data.expenses?.find(e => e.id === expenseId);
    
    if (!expense) {
        alert('⚠️ المصروف غير موجود');
        return;
    }
    
    const doctorsOptions = (data.doctors || [])
        .map(doc => `<option value="${doc.id}" ${doc.id === expense.doctorId ? 'selected' : ''}>${doc.name}</option>`)
        .join('');
    
    const modalContent = document.getElementById('serviceModalContent');
    if (!modalContent) return;
    
    modalContent.innerHTML = `
        <div class="modal-header">
            <h2>تعديل مصروف</h2>
            <button class="close-btn" onclick="closeModal('serviceModal')">&times;</button>
        </div>
        <form id="editExpenseForm" onsubmit="saveEditedExpense(event, '${expenseId}')">
            <div class="form-group">
                <label>البيان</label>
                <input type="text" id="editExpenseName" value="${expense.name}" placeholder="مثال: فواتير الكهرباء">
            </div>
            
            <div class="form-group">
                <label>المبلغ (ريال)</label>
                <input type="number" id="editExpenseAmount" value="${expense.amount}" step="0.01">
            </div>
            
            <div class="form-group">
                <label>الدكتور</label>
                <select id="editExpenseDoctorId">
                    <option value="">عام</option>
                    ${doctorsOptions}
                </select>
            </div>
            
            <div class="form-group">
                <label>التاريخ</label>
                <input type="date" id="editExpenseDate" value="${expense.date}">
            </div>
            
            <div class="form-group">
                <label>الوقت</label>
                <input type="time" id="editExpenseTime" value="${expense.time}">
            </div>
            
            <div class="form-group">
                <label>الملاحظات</label>
                <textarea id="editExpenseNotes" placeholder="أضف ملاحظات إضافية..." rows="3">${expense.notes || ''}</textarea>
            </div>
            
            <div class="modal-footer">
                <button type="submit" class="btn btn-success">✅ تحديث</button>
                <button type="button" class="btn btn-secondary" onclick="closeModal('serviceModal')">❌ إلغاء</button>
            </div>
        </form>
    `;
    
    const modal = document.getElementById('serviceModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('show');
        modal.classList.add('active');
    }
};

// حفظ تعديل المصروف
window.saveEditedExpense = function(e, expenseId) {
    try {
        e.preventDefault();
        
        console.log('🚀 saveEditedExpense استُدعيت');
        
        // الحصول على قيم الفورم مباشرة من الفورم نفسه
        const form = e.target;
        const formElements = form.elements;
        
        const name = (formElements.editExpenseName?.value || '').trim();
        const amountValue = formElements.editExpenseAmount?.value;
        const doctorId = (formElements.editExpenseDoctorId?.value || '').trim();
        const date = formElements.editExpenseDate?.value;
        const time = formElements.editExpenseTime?.value;
        const notes = (formElements.editExpenseNotes?.value || '').trim();
        
        console.log('✍️ القيم من الفورم:');
        console.log('  - name:', name);
        console.log('  - amountValue:', amountValue);
        
        // معالجة المبلغ
        let amount = 0;
        if (amountValue !== null && amountValue !== undefined && amountValue !== '') {
            const parsed = parseFloat(amountValue);
            amount = isNaN(parsed) ? 0 : parsed;
        }
        
        // اسم افتراضي
        const finalName = (name && name !== '') ? name : 'مصروف بدون بيان';
        
        console.log('  - finalName:', finalName);
        console.log('  - amount:', amount);
        
        const data = getData();
        const expense = data.expenses?.find(e => e.id === expenseId);
        
        if (!expense) {
            alert('⚠️ المصروف غير موجود');
            return;
        }
        
        expense.name = finalName;
        expense.amount = Math.abs(amount);
        expense.doctorId = doctorId;
        expense.date = date;
        expense.time = time;
        expense.notes = notes;
        expense.updatedAt = new Date().toISOString();
        
        console.log('💾 تحديث المصروف:', expense);
        saveData(data);
        
        // إغلاق النموذج وتحديث العرض
        setTimeout(() => {
            closeModal('serviceModal');
            filterExpensesByDoctor();
            alert('✅ تم تحديث المصروف بنجاح');
        }, 100);
        
    } catch (err) {
        console.error('❌ خطأ في تحديث المصروف:', err);
        alert('❌ خطأ: ' + err.message);
    }
};

// حذف مصروف
window.deleteExpense = function(expenseId) {
    if (!confirm('⚠️ هل أنت متأكد من حذف هذا المصروف؟')) return;
    
    const data = getData();
    data.expenses = (data.expenses || []).filter(e => e.id !== expenseId);
    
    saveData(data);
    filterExpensesByDoctor();
    
    alert('✅ تم حذف المصروف بنجاح');
};

// ============================================
// دوال التقارير
// ============================================

// ============================================
// دوال التقارير - نسخة محسّنة مع تقسيم الحصص
// ============================================

// دالة توقف عرض التقارير
window.showReportTab = function(tabName, element, e) {
    if (e) e.preventDefault();
    
    try {
        // إخفاء جميع تقارير الـ tabs
        const tabContents = document.querySelectorAll('.report-tab');
        tabContents.forEach(t => t.style.display = 'none');
        
        // إزالة الـ active class من جميع الأزرار
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(t => t.classList.remove('active'));
        
        // إضافة active للزر الحالي
        element.classList.add('active');
        
        // إظهار التقرير المختار
        const tabContent = document.getElementById(tabName + 'Report');
        if (tabContent) {
            tabContent.style.display = 'block';
            tabContent.style.visibility = 'visible';
            tabContent.style.opacity = '1';
            
            // 🔥 حل قسري لتبويب المختبر
            if (tabName === 'lab') {
                const labContainer = document.getElementById('labReportContainer');
                if (labContainer) {
                    labContainer.style.display = 'block';
                    labContainer.style.visibility = 'visible';
                    labContainer.style.opacity = '1';
                }
            }
            
            console.log("📊 فتح التقرير:", tabName);
            
            // استدعاء الدالة المناسبة لتوليد التقرير - مع تأخير صغير للتأكد من تحميل DOM
            setTimeout(() => {
                if (tabName === 'daily') {
                    window.generateDailyReport();
                } else if (tabName === 'monthly') {
                    window.generateMonthlyReport();
                } else if (tabName === 'yearly') {
                    window.generateYearlyReport();
                } else if (tabName === 'lab') {
                    console.log("🔬 استدعاء generateLabReport");
                    window.generateLabReport();
                } else if (tabName === 'distribution') {
                    window.updateDistributionReport();
                }
            }, 100);
        } else {
            console.error("❌ لم يتم العثور على التقرير:", tabName + 'Report');
        }
    } catch (err) {
        console.error("❌ خطأ في showReportTab:", err);
    }
};

// ============================================
// التقرير اليومي
// ============================================
// ============================================
// دوال مساعدة للتقارير
// ============================================

function getDefaultDoctorId(systemData) {
    const defaultDoctor = systemData.doctors.find(d => d.isDefault);
    return defaultDoctor ? defaultDoctor.id : null;
}

function calculateDefaultDoctorLabShare(systemData, reportType, filterValue) {
    // البحث عن الدكتور الافتراضي بطرق مختلفة
    let defaultDoctor = systemData.doctors.find(d => d.isDefault);
    
    // إذا لم نجده، نبحث عن "جميل" بالاسم
    if (!defaultDoctor) {
        defaultDoctor = systemData.doctors.find(d => 
            d.name && (d.name.includes('جميل') || d.name.includes('Jameel') || d.name.includes('jameel'))
        );
    }
    
    if (!defaultDoctor) return 0;
    
    let share = 0;
    const otherDoctorsPatients = systemData.patients.filter(p => p.doctorId !== defaultDoctor.id && !p.isArchived);

    otherDoctorsPatients.forEach(patient => {
        const date = new Date(patient.createdAt);
        let match = false;
        
        if (reportType === 'daily') {
            // filterValue بصيغة "Wed Dec 24 2025" (من toDateString())
            const patientDateStr = date.toDateString();
            match = patientDateStr === filterValue;
        } else if (reportType === 'monthly') {
            const [year, month] = filterValue.split('-');
            if (date.getFullYear() === parseInt(year) && (date.getMonth() + 1) === parseInt(month)) {
                match = true;
            }
        } else if (reportType === 'yearly' && date.getFullYear() === parseInt(filterValue)) {
            match = true;
        }
        
        if (match && patient.services) {
            patient.services.forEach(service => {
                // تحقق من الخدمات المختبرية بطرق مختلفة
                const isLabService = service.type === 'lab' || service.isLab || (service.name && service.name.includes('مختبر'));
                console.log('🔬 فحص خدمة:', {
                    name: service.name,
                    type: service.type,
                    isLab: service.isLab,
                    price: service.price,
                    isLabService: isLabService,
                    share30percent: (service.price || 0) * 0.30
                });
                
                if (isLabService) {
                    const labShare = (service.price || 0) * 0.30;
                    share += labShare;
                    console.log('✅ تم إضافة حصة مختبرية:', labShare, 'الإجمالي الآن:', share);
                }
            });
        }
    });

    console.log('📊 إجمالي حصة جميل من مختبرات الآخرين:', share);
    return share;
}

// ============================================
// التقرير اليومي
// ============================================
window.generateDailyReport = function() {
    const doctorId = document.getElementById('dailyReportDoctor').value;
    
    if (!doctorId) {
        document.getElementById('dailyReportContainer').innerHTML = '<div class="empty-state"><div class="empty-state-icon">📊</div><div class="empty-state-text">الرجاء اختيار دكتور لإنشاء التقرير</div></div>';
        return;
    }
    
    const systemData = JSON.parse(localStorage.getItem('clinic-data'));
    
    if (!systemData || !systemData.doctors) {
        document.getElementById('dailyReportContainer').innerHTML = '<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">لا توجد بيانات متاحة</div></div>';
        return;
    }
    
    const doctor = systemData.doctors.find(d => d.id === doctorId);
    
    if (!doctor) {
        document.getElementById('dailyReportContainer').innerHTML = '<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">الدكتور المختار غير موجود</div></div>';
        return;
    }
    
    const today = new Date().toDateString();
    console.log(`📋 التقرير اليومي - الدكتور: ${doctorId} (${doctor.name}), التاريخ: ${today}`);
    console.log(`📊 البيانات المتاحة: المرضى=${systemData.patients?.length || 0}, الخدمات=${systemData.services?.length || 0}, المصروفات=${systemData.expenses?.length || 0}`);
    
    // تحقق إذا كان الدكتور الحالي هو الافتراضي (بطرق مختلفة)
    let isDefaultDoctor = doctor.isDefault;
    if (!isDefaultDoctor) {
        // تحقق من الاسم إذا كان "جميل"
        isDefaultDoctor = doctor.name && (doctor.name.includes('جميل') || doctor.name.includes('Jameel') || doctor.name.includes('jameel'));
    }
    
    const todayPatients = systemData.patients.filter(p => 
        p.doctorId === doctorId && 
        !p.isArchived && 
        new Date(p.createdAt).toDateString() === today
    );
    
    // المصروفات: الخاصة بالدكتور + المصروفات العامة
    const todayExpenses = systemData.expenses.filter(e => {
        if (e.isArchived) return false;
        const expenseDate = new Date(e.date || e.createdAt).toDateString();
        // إضافة المصروفات الخاصة بالدكتور أو المصروفات العامة
        return expenseDate === today && (!e.doctorId || e.doctorId === doctorId || e.doctorId === '');
    });
    
    const totalExpenses = todayExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    console.log(`📊 تقرير يومي - ${doctorId}: عدد المصروفات=${todayExpenses.length}, المجموع=${totalExpenses}`);
    
    // الإيرادات من الخدمات غير المختبرية فقط (بدون خصم)
    let totalNonLabRevenue = 0;
    // حصة الدكتور من المختبرات (50% للافتراضي، 20% للآخرين)
    let doctorLabShare = 0;
    let totalLabCost = 0;
    const servicesSummary = {};
    
    todayPatients.forEach(patient => {
        if (!patient.services) return;
        
        // حساب المعاينة المجانية
        let consultationDeduction = 0;
        if (patient.freeConsultation) {
            const consultationService = patient.services.find(s => s.name === 'معاينة');
            if (consultationService) {
                consultationDeduction = consultationService.price || 0;
            }
        }
        
        patient.services.forEach(service => {
            const originalPrice = service.price || 0;
            
            if (!servicesSummary[service.name]) {
                servicesSummary[service.name] = { count: 0, total: 0 };
            }
            servicesSummary[service.name].count++;
            servicesSummary[service.name].total += originalPrice;
            
            // تحديد إذا كانت الخدمة مختبرية
            const isLabService = service.type === 'lab' || service.isLab;
            
            if (patient.doctorId === doctorId) {
                if (isLabService) {
                    // خدمة مختبرية: 50% للافتراضي، 20% للآخرين
                    const percentage = isDefaultDoctor ? 0.50 : 0.20;
                    doctorLabShare += originalPrice * percentage;
                } else {
                    // خدمة غير مختبرية (بما فيها المعاينة): 100% للدكتور
                    // لكن لا نضيفها إذا كانت مجانية
                    if (service.name !== 'معاينة' || !patient.freeConsultation) {
                        totalNonLabRevenue += originalPrice;
                    }
                }
            }
        });
    });
    
    // الإيرادات الفعلية = الخدمات غير المختبرية فقط (بدون خصم، بدون معاينة مجانية)
    let totalRevenue = totalNonLabRevenue;
    
    // حصة جميل من دكاترة آخرين فقط (وليس من خدماته الخاصة)
    let labShareFromOthers = 0;
    if (isDefaultDoctor) {
        labShareFromOthers = calculateDefaultDoctorLabShare(systemData, 'daily', today);
        console.log('💰 حصة جميل من المختبرات الخارجية (30%):', labShareFromOthers);
    }
    
    // حساب إجمالي المبلغ (netProfit)
    let netProfit;
    if (isDefaultDoctor) {
        // الدكتور الافتراضي: الإيرادات + 50% من المختبر + 30% من مختبرات الآخرين - المصروفات
        netProfit = totalRevenue + doctorLabShare + labShareFromOthers - totalExpenses;
    } else {
        // الدكتور غير الافتراضي: الإيرادات + 20% من المختبر - المصروفات
        netProfit = totalRevenue + doctorLabShare - totalExpenses;
    }
    
    let html = `
        <div class="card">
            <div class="card-header">
                <h3 class="card-title">تقرير يومي - ${doctor.name}</h3>
                <span class="badge badge-info">${new Date().toLocaleDateString('ar-EG')}</span>
            </div>
            <div class="card-body">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 20px;">
                    <div class="card" style="background: #D5F4E6; border-right: 4px solid #27AE60; padding: 8px; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                        <h4 style="color: #0B5345; margin-bottom: 3px; font-size: 10px; font-weight: 600;">عدد المرضى</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #0B5345; margin: 0;">${todayPatients.length}</p>
                    </div>
                    <div class="card" style="background: #D6EAF8; border-right: 4px solid #2C5F7C; padding: 8px;">
                        <h4 style="color: #1B4F72; margin-bottom: 3px; font-size: 10px; font-weight: 600;">إجمالي الإيرادات</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #1B4F72; margin: 0;">${totalRevenue.toFixed(2)}</p>
                    </div>
                    ${isDefaultDoctor ? `
                    <div class="card" style="background: #E8D4F0; border-right: 4px solid #8E44AD; padding: 8px;">
                        <h4 style="color: #5B2C6F; margin-bottom: 3px; font-size: 10px; font-weight: 600;"> نسبة 50% من المختبر</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #5B2C6F; margin: 0;">${doctorLabShare.toFixed(2)}</p>
                    </div>
                    ` : `
                    <div class="card" style="background: #E8D4F0; border-right: 4px solid #8E44AD; padding: 8px;">
                        <h4 style="color: #5B2C6F; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 20% من المختبر</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #5B2C6F; margin: 0;">${doctorLabShare.toFixed(2)}</p>
                    </div>
                    `}
                    <div class="card" style="background: #FCF3CF; border-right: 4px solid #F39C12; padding: 8px;">
                        <h4 style="color: #7D6608; margin-bottom: 3px; font-size: 10px; font-weight: 600;">المصروفات</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #7D6608; margin: 0;">${totalExpenses.toFixed(2)}</p>
                    </div>
                    ${isDefaultDoctor ? `
                    <div class="card" style="background: #D5E8D4; border-right: 4px solid #82B366; padding: 8px;">
                        <h4 style="color: #2D5016; margin-bottom: 3px; font-size: 10px; font-weight: 600;"> نسبة 30% من الدكاترة</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #2D5016; margin: 0;">${labShareFromOthers.toFixed(2)}</p>
                    </div>
                    ` : ''}
                    <div class="card" style="background: ${netProfit >= 0 ? '#D5F4E6' : '#FADBD8'}; border-right: 4px solid ${netProfit >= 0 ? '#27AE60' : '#E74C3C'}; padding: 8px;">
                        <h4 style="color: ${netProfit >= 0 ? '#0B5345' : '#78281F'}; margin-bottom: 3px; font-size: 10px; font-weight: 600;">المبلغ الكلي</h4>
                        <p style="font-size: 16px; font-weight: 700; color: ${netProfit >= 0 ? '#0B5345' : '#78281F'}; margin: 0;">${netProfit.toFixed(2)}</p>
                    </div>
                </div>
    `;
    
    // عرض رسالة إذا لم يكن هناك مرضى
    if (todayPatients.length === 0) {
        html += '<div class="card" style="background: #FFF3CD; border: 1px solid #FFC107; padding: 15px; border-radius: 6px; text-align: center; color: #856404;"><p>📭 لا توجد زيارات مسجلة لهذا الدكتور في هذا اليوم</p></div>';
    } else {
        // جدول ملخص الخدمات
        if (Object.keys(servicesSummary).length > 0) {
            html += `
                <h4 style="color: #2C5F7C; margin: 20px 0 10px;">ملخص الخدمات</h4>
                <div class="table-container">
                    <table>
                        <thead>
                            <tr>
                                <th>الخدمة</th>
                                <th>العدد</th>
                                <th>المبلغ الإجمالي (المدفوع)</th>
                            </tr>
                        </thead>
                        <tbody>
            `;
            
            Object.keys(servicesSummary).forEach(serviceName => {
                const service = servicesSummary[serviceName];
                html += `
                    <tr>
                        <td>${serviceName}</td>
                        <td>${service.count}</td>
                        <td>${service.total.toFixed(2)} ريال</td>
                    </tr>
                `;
            });
            
            html += `
                        </tbody>
                    </table>
                </div>
            `;
        }
    }
    
    html += `
            </div>
        </div>
    `;
    
    document.getElementById('dailyReportContainer').innerHTML = html;
};

// ============================================
// التقرير الشهري
// ============================================
window.generateMonthlyReport = function() {
    const doctorId = document.getElementById('monthlyReportDoctor').value;
    const monthInput = document.getElementById('monthlyReportMonth').value;
    
    if (!doctorId || !monthInput) {
        document.getElementById('monthlyReportContainer').innerHTML = '<div class="empty-state"><div class="empty-state-icon">📊</div><div class="empty-state-text">الرجاء اختيار دكتور وشهر لإنشاء التقرير</div></div>';
        return;
    }
    
    const systemData = JSON.parse(localStorage.getItem('clinic-data'));
    const doctor = systemData.doctors.find(d => d.id === doctorId);
    const [year, month] = monthInput.split('-');
    
    const isDefaultDoctor = doctor.isDefault;
    
    const monthPatients = systemData.patients.filter(p => {
        if (p.doctorId !== doctorId) return false;
        const date = new Date(p.createdAt);
        return date.getFullYear() === parseInt(year) && (date.getMonth() + 1) === parseInt(month);
    });
    
    // المصروفات: الخاصة بالدكتور + المصروفات العامة
    const monthExpenses = systemData.expenses.filter(e => {
        const date = new Date(e.date || e.createdAt);
        const yearMatch = date.getFullYear() === parseInt(year);
        const monthMatch = (date.getMonth() + 1) === parseInt(month);
        // إضافة المصروفات الخاصة بالدكتور أو المصروفات العامة
        const doctorMatch = !e.doctorId || e.doctorId === doctorId || e.doctorId === '';
        return yearMatch && monthMatch && doctorMatch;
    });
    
    const totalExpenses = monthExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    console.log(`📊 تقرير شهري - ${doctorId} (${month}/${year}): عدد المصروفات=${monthExpenses.length}, المجموع=${totalExpenses}`);
    
    // الإيرادات من الخدمات غير المختبرية فقط (بدون خصم)
    let totalNonLabRevenue = 0;
    // حصة الدكتور من المختبرات (50% للافتراضي، 20% للآخرين)
    let doctorLabShare = 0;
    let totalLabCost = 0;
    const servicesSummary = {};

    monthPatients.forEach(patient => {
        if (!patient.services) return;
        
        // حساب المعاينة المجانية
        let consultationDeduction = 0;
        if (patient.freeConsultation) {
            const consultationService = patient.services.find(s => s.name === 'معاينة');
            if (consultationService) {
                consultationDeduction = consultationService.price || 0;
            }
        }
        
        patient.services.forEach(service => {
            const originalPrice = service.price || 0;
            
            if (!servicesSummary[service.name]) {
                servicesSummary[service.name] = { count: 0, total: 0 };
            }
            servicesSummary[service.name].count++;
            servicesSummary[service.name].total += originalPrice;
            
            // تحديد إذا كانت الخدمة مختبرية
            const isLabService = service.type === 'lab' || service.isLab;
            
            if (patient.doctorId === doctorId) {
                if (isLabService) {
                    // خدمة مختبرية: 50% للافتراضي، 20% للآخرين
                    const percentage = isDefaultDoctor ? 0.50 : 0.20;
                    doctorLabShare += originalPrice * percentage;
                } else {
                    // خدمة غير مختبرية (بما فيها المعاينة): 100% للدكتور
                    // لكن لا نضيفها إذا كانت مجانية
                    if (service.name !== 'معاينة' || !patient.freeConsultation) {
                        totalNonLabRevenue += originalPrice;
                    }
                }
            }
        });
    });
    
    // الإيرادات الفعلية = الخدمات غير المختبرية فقط (بدون خصم، بدون معاينة مجانية)
    let totalRevenue = totalNonLabRevenue;
    
    // حصة جميل من دكاترة آخرين فقط
    let labShareFromOthers = 0;
    if (isDefaultDoctor) {
        labShareFromOthers = calculateDefaultDoctorLabShare(systemData, 'monthly', monthInput);
    }
    
    // حساب إجمالي المبلغ (netProfit)
    let netProfit;
    if (isDefaultDoctor) {
        // الدكتور الافتراضي: الإيرادات + 50% من المختبر + 30% من مختبرات الآخرين - المصروفات
        netProfit = totalRevenue + doctorLabShare + labShareFromOthers - totalExpenses;
    } else {
        // الدكتور غير الافتراضي: الإيرادات + 20% من المختبر - المصروفات
        netProfit = totalRevenue + doctorLabShare - totalExpenses;
    }
    const monthName = new Date(year, month - 1).toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });
    
    let html = `
        <div class="card">
            <div class="card-header">
                <h3 class="card-title">تقرير شهري - ${doctor.name}</h3>
                <span class="badge badge-info">${monthName}</span>
            </div>
            <div class="card-body">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 20px;">
                    <div class="card" style="background: #D5F4E6; border-right: 4px solid #27AE60; padding: 8px; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                        <h4 style="color: #0B5345; margin-bottom: 3px; font-size: 10px; font-weight: 600;">عدد المرضى</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #0B5345; margin: 0;">${monthPatients.length}</p>
                    </div>
                    <div class="card" style="background: #D6EAF8; border-right: 4px solid #2C5F7C; padding: 8px;">
                        <h4 style="color: #1B4F72; margin-bottom: 3px; font-size: 10px; font-weight: 600;">إجمالي الإيرادات</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #1B4F72; margin: 0;">${totalRevenue.toFixed(2)}</p>
                    </div>
                    ${isDefaultDoctor ? `
                    <div class="card" style="background: #E8D4F0; border-right: 4px solid #8E44AD; padding: 8px;">
                        <h4 style="color: #5B2C6F; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 50%</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #5B2C6F; margin: 0;">${doctorLabShare.toFixed(2)}</p>
                    </div>
                    ` : `
                    <div class="card" style="background: #E8D4F0; border-right: 4px solid #8E44AD; padding: 8px;">
                        <h4 style="color: #5B2C6F; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 20%</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #5B2C6F; margin: 0;">${doctorLabShare.toFixed(2)}</p>
                    </div>
                    `}
                    <div class="card" style="background: #FCF3CF; border-right: 4px solid #F39C12; padding: 8px;">
                        <h4 style="color: #7D6608; margin-bottom: 3px; font-size: 10px; font-weight: 600;">المصروفات</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #7D6608; margin: 0;">${totalExpenses.toFixed(2)}</p>
                    </div>
                    ${isDefaultDoctor ? `
                    <div class="card" style="background: #D5E8D4; border-right: 4px solid #82B366; padding: 8px;">
                        <h4 style="color: #2D5016; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 30%</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #2D5016; margin: 0;">${labShareFromOthers.toFixed(2)}</p>
                    </div>
                    ` : ''}
                    <div class="card" style="background: ${netProfit >= 0 ? '#D5F4E6' : '#FADBD8'}; border-right: 4px solid ${netProfit >= 0 ? '#27AE60' : '#E74C3C'}; padding: 8px;">
                        <h4 style="color: ${netProfit >= 0 ? '#0B5345' : '#78281F'}; margin-bottom: 3px; font-size: 10px; font-weight: 600;">المبلغ الكلي</h4>
                        <p style="font-size: 16px; font-weight: 700; color: ${netProfit >= 0 ? '#0B5345' : '#78281F'}; margin: 0;">${netProfit.toFixed(2)}</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('monthlyReportContainer').innerHTML = html;
};

// ============================================
// التقرير السنوي
// ============================================
window.generateYearlyReport = function() {
    const doctorId = document.getElementById('yearlyReportDoctor').value;
    const year = document.getElementById('yearlyReportYear').value;
    
    if (!doctorId || !year) {
        document.getElementById('yearlyReportContainer').innerHTML = '<div class="empty-state"><div class="empty-state-icon">📊</div><div class="empty-state-text">الرجاء اختيار دكتور وسنة لإنشاء التقرير</div></div>';
        return;
    }
    
    const systemData = JSON.parse(localStorage.getItem('clinic-data'));
    const doctor = systemData.doctors.find(d => d.id === doctorId);
    
    const isDefaultDoctor = doctor.isDefault;
    
    const yearPatients = systemData.patients.filter(p => {
        if (p.doctorId !== doctorId) return false;
        const date = new Date(p.createdAt);
        return date.getFullYear() === parseInt(year);
    });
    
    // المصروفات: الخاصة بالدكتور + المصروفات العامة
    const yearExpenses = systemData.expenses.filter(e => {
        const date = new Date(e.date || e.createdAt);
        const yearMatch = date.getFullYear() === parseInt(year);
        // إضافة المصروفات الخاصة بالدكتور أو المصروفات العامة
        const doctorMatch = !e.doctorId || e.doctorId === doctorId || e.doctorId === '';
        return yearMatch && doctorMatch;
    });
    
    const totalExpenses = yearExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    console.log(`📊 تقرير سنوي - ${doctorId} (${year}): عدد المصروفات=${yearExpenses.length}, المجموع=${totalExpenses}`);
    
    // الإيرادات من الخدمات غير المختبرية فقط (بدون خصم)
    let totalNonLabRevenue = 0;
    // حصة الدكتور من المختبرات (50% للافتراضي، 20% للآخرين)
    let doctorLabShare = 0;
    let totalLabCost = 0;
    const servicesSummary = {};

    yearPatients.forEach(patient => {
        if (!patient.services) return;
        
        // حساب المعاينة المجانية
        let consultationDeduction = 0;
        if (patient.freeConsultation) {
            const consultationService = patient.services.find(s => s.name === 'معاينة');
            if (consultationService) {
                consultationDeduction = consultationService.price || 0;
            }
        }
        
        patient.services.forEach(service => {
            const originalPrice = service.price || 0;
            
            if (!servicesSummary[service.name]) {
                servicesSummary[service.name] = { count: 0, total: 0 };
            }
            servicesSummary[service.name].count++;
            servicesSummary[service.name].total += originalPrice;
            
            // تحديد إذا كانت الخدمة مختبرية
            const isLabService = service.type === 'lab' || service.isLab;
            
            if (patient.doctorId === doctorId) {
                if (isLabService) {
                    // خدمة مختبرية: 50% للافتراضي، 20% للآخرين
                    const percentage = isDefaultDoctor ? 0.50 : 0.20;
                    doctorLabShare += originalPrice * percentage;
                } else {
                    // خدمة غير مختبرية (بما فيها المعاينة): 100% للدكتور
                    // لكن لا نضيفها إذا كانت مجانية
                    if (service.name !== 'معاينة' || !patient.freeConsultation) {
                        totalNonLabRevenue += originalPrice;
                    }
                }
            }
        });
    });
    
    // الإيرادات الفعلية = الخدمات غير المختبرية فقط (بدون خصم، بدون معاينة مجانية)
    let totalRevenue = totalNonLabRevenue;
    
    // حصة جميل من دكاترة آخرين فقط
    let labShareFromOthers = 0;
    if (isDefaultDoctor) {
        labShareFromOthers = calculateDefaultDoctorLabShare(systemData, 'yearly', year);
    }
    
    // حساب إجمالي المبلغ (netProfit)
    let netProfit;
    if (isDefaultDoctor) {
        // الدكتور الافتراضي: الإيرادات + 50% من المختبر + 30% من مختبرات الآخرين - المصروفات
        netProfit = totalRevenue + doctorLabShare + labShareFromOthers - totalExpenses;
    } else {
        // الدكتور غير الافتراضي: الإيرادات + 20% من المختبر - المصروفات
        netProfit = totalRevenue + doctorLabShare - totalExpenses;
    }
    
    let html = `
        <div class="card">
            <div class="card-header">
                <h3 class="card-title">تقرير سنوي - ${doctor.name}</h3>
                <span class="badge badge-info">${year}</span>
            </div>
            <div class="card-body">
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 20px;">
                    <div class="card" style="background: #D5F4E6; border-right: 4px solid #27AE60; padding: 8px; display: flex; flex-direction: column; justify-content: center; align-items: center;">
                        <h4 style="color: #0B5345; margin-bottom: 3px; font-size: 10px; font-weight: 600;">عدد المرضى</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #0B5345; margin: 0;">${yearPatients.length}</p>
                    </div>
                    <div class="card" style="background: #D6EAF8; border-right: 4px solid #2C5F7C; padding: 8px;">
                        <h4 style="color: #1B4F72; margin-bottom: 3px; font-size: 10px; font-weight: 600;">إجمالي الإيرادات</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #1B4F72; margin: 0;">${totalRevenue.toFixed(2)}</p>
                    </div>
                    ${isDefaultDoctor ? `
                    <div class="card" style="background: #E8D4F0; border-right: 4px solid #8E44AD; padding: 8px;">
                        <h4 style="color: #5B2C6F; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 50%</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #5B2C6F; margin: 0;">${doctorLabShare.toFixed(2)}</p>
                    </div>
                    ` : `
                    <div class="card" style="background: #E8D4F0; border-right: 4px solid #8E44AD; padding: 8px;">
                        <h4 style="color: #5B2C6F; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 20%</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #5B2C6F; margin: 0;">${doctorLabShare.toFixed(2)}</p>
                    </div>
                    `}
                    <div class="card" style="background: #FCF3CF; border-right: 4px solid #F39C12; padding: 8px;">
                        <h4 style="color: #7D6608; margin-bottom: 3px; font-size: 10px; font-weight: 600;">المصروفات</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #7D6608; margin: 0;">${totalExpenses.toFixed(2)}</p>
                    </div>
                    ${isDefaultDoctor ? `
                    <div class="card" style="background: #D5E8D4; border-right: 4px solid #82B366; padding: 8px;">
                        <h4 style="color: #2D5016; margin-bottom: 3px; font-size: 10px; font-weight: 600;">نسبة 30%</h4>
                        <p style="font-size: 16px; font-weight: 700; color: #2D5016; margin: 0;">${labShareFromOthers.toFixed(2)}</p>
                    </div>
                    ` : ''}
                    <div class="card" style="background: ${netProfit >= 0 ? '#D5F4E6' : '#FADBD8'}; border-right: 4px solid ${netProfit >= 0 ? '#27AE60' : '#E74C3C'}; padding: 8px;">
                        <h4 style="color: ${netProfit >= 0 ? '#0B5345' : '#78281F'}; margin-bottom: 3px; font-size: 10px; font-weight: 600;">المبلغ الكلي</h4>
                        <p style="font-size: 16px; font-weight: 700; color: ${netProfit >= 0 ? '#0B5345' : '#78281F'}; margin: 0;">${netProfit.toFixed(2)}</p>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('yearlyReportContainer').innerHTML = html;
};

// ============================================
// تقرير المختبرات
// ============================================
window.generateLabReport = function() {
    try {
        console.log("🔬 بدء تقرير المختبر...");
        
        // الحصول على الحاوية
        const container = document.getElementById('labReportContainer');
        if (!container) {
            console.error("❌ labReportContainer not found!");
            return;
        }
        
        // 🔥 إضافة حل قسري للتأكد من أن الحاوية مرئية
        container.style.display = 'block';
        container.style.visibility = 'visible';
        container.style.opacity = '1';
        
        // عرض رسالة التحميل
        container.innerHTML = '<p style="text-align: center; color: #666;">جاري تحميل البيانات...</p>';
        
        // تحميل البيانات مباشرة من localStorage
        const rawData = localStorage.getItem('clinic-data');
        if (!rawData) {
            container.innerHTML = '<p style="text-align: center; color: red;">❌ لا توجد بيانات</p>';
            console.error("❌ لا توجد بيانات في localStorage");
            return;
        }
        
        const systemData = JSON.parse(rawData);
        const patients = systemData.patients || [];
        const periodSelect = document.getElementById('labReportPeriod');
        const period = periodSelect ? periodSelect.value : 'all';
        
        console.log("📊 الفترة المختارة:", period);
        console.log("👥 عدد المرضى:", patients.length);
        
        let totalLabShare = 0;
        const labSummary = {}; 

        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); 

        const isDateMatch = (dateString) => {
            if (!dateString) return false;
            
            try {
                const serviceDate = new Date(dateString);
                
                if (period === 'all' || !period) {
                    return true;
                } 
                
                const serviceDay = new Date(serviceDate.getFullYear(), serviceDate.getMonth(), serviceDate.getDate());

                if (period === 'today') {
                    return serviceDay.getTime() === today.getTime(); 
                } 
                
                if (period === 'month') {
                    return serviceDate.getFullYear() === now.getFullYear() && serviceDate.getMonth() === now.getMonth();
                } 
                
                if (period === 'year') {
                    return serviceDate.getFullYear() === now.getFullYear();
                }
                
                return true;
            } catch (e) {
                return false;
            }
        };
        
        // معالجة جميع المرضى
        patients.forEach((patient, idx) => {
            // استبعد المرضى المؤرشفين فقط في التقرير اليومي
            if (patient.isArchived && period === 'today') return;
            if (!patient.createdAt || !isDateMatch(patient.createdAt)) return;
            
            console.log(`👤 معالجة مريض ${idx + 1}: ${patient.name}`);
            
            if (patient.services && Array.isArray(patient.services)) {
                patient.services.forEach(service => {
                    if (!service) return;
                    
                    // Check if it's a lab service (by type OR by isLab flag OR by name)
                    const isLabService = service.type === 'lab' || 
                                        service.isLab === true || 
                                        (service.name && (
                                            service.name.includes('فحص') || 
                                            service.name.includes('تحليل') ||
                                            service.name.includes('أشعة') ||
                                            service.name.includes('عينة')
                                        ));
                    
                    if (isLabService) { 
                        const price = parseFloat(service.price || 0);
                        const labShare = price * 0.50;
                        totalLabShare += labShare;
                        const serviceName = service.name || 'خدمة غير معرفة';

                        if (!labSummary[serviceName]) {
                            labSummary[serviceName] = {
                                count: 0,
                                totalLabShare: 0
                            };
                        }
                        
                        labSummary[serviceName].count += 1;
                        labSummary[serviceName].totalLabShare += labShare;
                        
                        console.log(`  ✓ خدمة مختبرية: ${serviceName} - السعر: ${price} - الحصة: ${labShare}`);
                    }
                });
            }
        });

        console.log("📋 ملخص البيانات:");
        console.log("عدد الخدمات المختلفة:", Object.keys(labSummary).length);
        console.log("إجمالي الحصة:", totalLabShare.toFixed(2));
        console.log(labSummary);

        let labRowsHTML = '';
        Object.keys(labSummary).sort().forEach(serviceName => {
            const summary = labSummary[serviceName];
            labRowsHTML += `
                <tr>
                    <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${serviceName}</td>
                    <td style="padding: 12px; border: 1px solid #ddd; text-align: center;">${summary.count}</td>
                    <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${summary.totalLabShare.toFixed(2)} ريال</td>
                </tr>
            `;
        });
        
        let labReportHTML = '';
        
        if (Object.keys(labSummary).length > 0) {
            labReportHTML = `
                <div class="print-content">
                    <h3 style="text-align: center; margin-bottom: 20px; color: #2c3e50;">📊 تقرير حساب المختبرات الإجمالي</h3>
                    
                    <table class="lab-summary-table" style="width: 100%; border-collapse: collapse; margin: 20px 0; background: white;">
                        <thead>
                            <tr style="background: #2c3e50; color: white;">
                                <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">الفحص (اسم الخدمة)</th>
                                <th style="padding: 12px; border: 1px solid #ddd; text-align: center;">عدد الفحوصات</th>
                                <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">المبلغ الكلي لحصة المختبر (50%)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${labRowsHTML} 
                        </tbody>
                        <tfoot>
                            <tr style="background: #f5f5f5; font-weight: bold;">
                                <td colspan="2" style="padding: 12px; border: 1px solid #ddd; text-align: left;">المجموع الكلي:</td>
                                <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${totalLabShare.toFixed(2)} ريال</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            `;
        } else {
            labReportHTML = `
                <div class="print-content" style="text-align: center; padding: 40px;">
                    <p style="font-size: 16px; color: #999;">
                        ❌ لا توجد فحوصات مختبرية مسجلة في النظام للفترة المختارة
                    </p>
                </div>
            `;
        }

        console.log("🔧 محتوى الجدول:", labReportHTML.substring(0, 200));
        
        // 🔥 حل قسري: التأكد من عرض المحتوى
        container.innerHTML = '';  // مسح أولاً
        setTimeout(() => {
            container.innerHTML = labReportHTML;
            
            // إعادة تعيين styles للتأكد من الرؤية
            container.style.display = 'block';
            container.style.visibility = 'visible';
            container.style.opacity = '1';
            
            console.log("✅ تم عرض تقرير المختبر بنجاح");
            console.log("🔍 التحقق من المحتوى:");
            console.log("محتوى HTML:", container.innerHTML.substring(0, 200));
            console.log("عدد الصفوف:", document.querySelectorAll('.lab-summary-table tbody tr').length);
        }, 10);
        
    } catch (err) {
        console.error("❌ خطأ في generateLabReport:", err);
        const container = document.getElementById('labReportContainer');
        if (container) {
            container.innerHTML = '<p style="color: red; padding: 20px;">❌ خطأ في تحميل التقرير: ' + err.message + '</p>';
        }
    }
};

// ============================================
// دوال الطباعة
// ============================================

window.printReport = function(reportType) {
    let reportContainer;
    let reportTitle;
    
    switch(reportType) {
        case 'daily':
            reportContainer = document.getElementById('dailyReportContainer');
            reportTitle = 'تقرير يومي';
            break;
        case 'monthly':
            reportContainer = document.getElementById('monthlyReportContainer');
            reportTitle = 'تقرير شهري';
            break;
        case 'yearly':
            reportContainer = document.getElementById('yearlyReportContainer');
            reportTitle = 'تقرير سنوي';
            break;
        case 'lab':
            reportContainer = document.getElementById('labReportContainer');
            reportTitle = 'تقرير المختبر';
            break;
        default:
            console.error('نوع تقرير غير مدعوم للطباعة.');
            return;
    }

    if (!reportContainer) {
        alert(`لم يتم العثور على محتوى التقرير (${reportTitle}). يرجى توليد التقرير أولاً.`);
        return;
    }
    
    let printContent = `
        <div class="print-header">
            <h1>نظام إدارة المركز الطبي</h1>
            <h2>د/ جميل الخالدي</h2>
            <p>${reportTitle} - تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}</p>
        </div>
        <div class="print-content">
            ${reportContainer.innerHTML}
        </div>
        <div class="print-footer">
            <p>تم إنشاء التقرير بواسطة نظام إدارة المركز الطبي</p>
        </div>
    `;
    
    const printArea = document.getElementById('printArea');
    if (printArea) {
        printArea.innerHTML = printContent;
    } else {
        console.error('لم يتم العثور على منطقة الطباعة بالمعرّف "printArea".');
        return;
    }
    
    window.print();
    
    setTimeout(() => {
        printArea.innerHTML = '';
    }, 100);
}

// ============================================
// دالة الأرشفة
// ============================================

window.archiveToday = function() {
    if (!confirm('تاكيد: هل تريد ارشفة عمل اليوم؟')) return;
    
    try {
        const rawData = localStorage.getItem('clinic-data');
        if (!rawData) {
            alert('لا توجد بيانات');
            return;
        }
        
        let data = JSON.parse(rawData);
        const today = new Date().toISOString().split('T')[0];
        let pCount = 0, eCount = 0;
        
        console.log("🔍 الأرشفة - التاريخ:", today);
        
        // Archive patients with immediate verification
        for (let i = 0; i < data.patients.length; i++) {
            const date = data.patients[i].createdAt ? data.patients[i].createdAt.split('T')[0] : '';
            if (date === today && !data.patients[i].isArchived) {
                data.patients[i].isArchived = true;
                pCount++;
                console.log("  ✓", data.patients[i].name);
            }
        }
        
        // Archive expenses  
        for (let i = 0; i < data.expenses.length; i++) {
            const date = data.expenses[i].createdAt ? data.expenses[i].createdAt.split('T')[0] : '';
            if (date === today && !data.expenses[i].isArchived) {
                data.expenses[i].isArchived = true;
                eCount++;
            }
        }
        
        // Force save to localStorage
        localStorage.setItem('clinic-data', JSON.stringify(data));
        
        // Verify save
        const verify = JSON.parse(localStorage.getItem('clinic-data'));
        const savedActive = verify.patients.filter(p => !p.isArchived).length;
        
        console.log("✅ تم الحفظ - المرضى النشطين بعد الأرشفة:", savedActive);
        
        alert('تم الارشفة: ' + pCount + ' مريض، ' + eCount + ' مصروف\n\nسيتم إعادة تحميل الصفحة...');
        
        // Force full reload
        setTimeout(() => {
            location.reload();
        }, 500);
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.showSection = function(sectionId) {
    try {
        console.log("🔄 عرض القسم:", sectionId);
        
        // إخفاء جميع الأقسام
        const sections = document.querySelectorAll('.content-section');
        console.log("📊 عدد الأقسام:", sections.length);
        sections.forEach(s => {
            s.style.display = 'none';
            console.log("  - إخفاء:", s.id);
        });
        
        // إظهار القسم المختار
        const section = document.getElementById(sectionId);
        if (section) {
            section.style.display = 'block';
            console.log("✅ تم عرض القسم:", sectionId);
            
            // تحديث البيانات عند الانتقال
            if (sectionId === 'addPatient') {
                window.loadDoctors();
            } else if (sectionId === 'patientsList') {
                window.loadPatientsList();
                window.updateFilterDoctors();
            } else if (sectionId === 'invoices') {
                window.loadInvoices();
                window.updateFilterDoctors();
            } else if (sectionId === 'expenses') {
                // استخدام النظام الجديد للمصروفات
                const container = section;
                if (window.renderExpenses) {
                    container.innerHTML = window.renderExpenses();
                    window.filterExpensesByDoctor();
                }
            } else if (sectionId === 'reports') {
                // تحديث قوائم الأطباء عند فتح التقارير
                if (window.updateReportDoctors) {
                    window.updateReportDoctors();
                }
            } else if (sectionId === 'settings') {
                console.log("✅ تم فتح الإعدادات - عرض البطاقات");
                // Force redraw of settings cards
                const settingsSection = document.getElementById('settings');
                if (settingsSection) {
                    settingsSection.style.display = 'block';
                    // Ensure all cards are visible
                    const cards = settingsSection.querySelectorAll('.card');
                    cards.forEach(card => {
                        card.style.display = 'block';
                        card.style.visibility = 'visible';
                    });
                    console.log("📊 عدد بطاقات الإعدادات:", cards.length);
                }
            } else if (sectionId === 'manageDoctors') {
                if (window.loadManageDoctors) window.loadManageDoctors();
            } else if (sectionId === 'reviewArchive') {
                if (window.loadReviewArchive) window.loadReviewArchive();
            } else if (sectionId === 'servicePrices') {
                if (window.loadServicePrices) window.loadServicePrices();
            } else if (sectionId === 'manageLabs') {
                if (window.loadManageLabs) window.loadManageLabs();
            } else if (sectionId === 'changePassword') {
                if (window.loadChangePassword) window.loadChangePassword();
            }
        } else {
            console.error("❌ لم يتم العثور على القسم:", sectionId);
        }
    } catch (err) {
        console.error("❌ خطأ في عرض القسم:", err);
    }
};

// ============================================
// دالة تحديث قوائم الأطباء في التقارير
// ============================================

window.updateReportDoctors = function() {
    try {
        console.log('🔄 جاري تحديث قوائم الأطباء...');
        
        // جلب البيانات من localStorage مباشرة باستخدام نفس المفتاح
        const systemData = JSON.parse(localStorage.getItem('clinic-data')) || {};
        let doctors = systemData.doctors || [];
        
        console.log('📋 عدد الأطباء الموجودة:', doctors.length);
        console.log('📋 الأطباء المتاحة:', doctors);
        
        // إذا لم توجد أطباء، أضف الأطباء الافتراضيين
        if (doctors.length === 0) {
            console.log('⚠️ لا توجد أطباء - سيتم إضافة أطباء افتراضية');
            doctors = [
                { id: 'doc_default', name: 'د. جميل الخالدي', specialty: 'عام', isDefault: true },
                { id: 'doc_ali', name: 'د. علي محمد', specialty: 'عام' },
                { id: 'doc_fatima', name: 'د. فاطمة أحمد', specialty: 'أمراض النساء' }
            ];
            
            // تحديث البيانات بالأطباء الجدد
            systemData.doctors = doctors;
            
            // حفظ البيانات في localStorage
            localStorage.setItem('clinic-data', JSON.stringify(systemData));
            console.log('✅ تم إضافة وحفظ الأطباء الافتراضيين');
        }
        
        // قوائم الأطباء في الأقسام المختلفة
        const doctorSelects = [
            'dailyReportDoctor',
            'monthlyReportDoctor',
            'yearlyReportDoctor'
        ];
        
        doctorSelects.forEach(selectId => {
            const select = document.getElementById(selectId);
            console.log(`🔍 البحث عن: ${selectId}`, select ? '✅ وجد' : '❌ لم يجد');
            
            if (select) {
                // تنظيف القائمة
                select.innerHTML = '';
                
                // خيار اختر دكتور
                const allOption = document.createElement('option');
                allOption.value = '';
                allOption.textContent = '-- اختر دكتور --';
                select.appendChild(allOption);
                
                // إضافة الأطباء
                if (doctors.length > 0) {
                    doctors.forEach(doctor => {
                        const option = document.createElement('option');
                        option.value = doctor.id || '';
                        option.textContent = doctor.name || 'غير معروف';
                        select.appendChild(option);
                        console.log(`✅ أضيف الدكتور: ${doctor.name}`);
                    });
                } else {
                    console.log('⚠️ لا توجد أطباء محفوظة');
                }
            }
        });
        
        console.log('✅ تم تحديث قوائم الأطباء في التقارير بنجاح');
    } catch (err) {
        console.error('❌ خطأ في تحديث قوائم الأطباء:', err);
    }
};

// ============================================
// دالة إدارة الأطباء والأقسام
// ============================================

window.loadManageDoctors = function() {
    try {
        const container = document.getElementById('doctorsListContainer');
        if (!container) return;
        
        // Load fresh data directly from localStorage
        const rawData = localStorage.getItem('clinic-data');
        let data = {doctors: []};
        if (rawData) {
            data = JSON.parse(rawData);
        }
        
        console.log('✅ تم تحميل بيانات الأطباء من localStorage');
        
        let html = '<h2>👨‍⚕️ إدارة الأقسام والأطباء</h2>';
        html += '<button onclick="addNewDoctorSimple()" style="padding:10px 20px; background:#3498db; color:white; border:none; border-radius:4px; cursor:pointer; margin:20px 0;">➕ إضافة دكتور</button>';
        html += '<table style="width:100%; border-collapse:collapse;">';
        html += '<tr style="background:#2c3e50; color:white;"><th style="padding:10px; text-align:right;">الاسم</th><th style="padding:10px; text-align:right;">التخصص</th><th style="padding:10px; text-align:right;">السعر</th><th style="padding:10px; text-align:center;">الإجراء</th></tr>';
        
        if (data.doctors && data.doctors.length > 0) {
            console.log('عدد الأطباء:', data.doctors.length);
            data.doctors.forEach((doc, index) => {
                console.log(`الدكتور ${index}:`, doc);
                const canDelete = doc.id !== 'doc_default';
                const docName = (doc.name || 'لم يتم تعيين').toString();
                const docSpecialty = (doc.specialty || 'لم يتم تعيين').toString();
                const docPrice = (doc.consultationPrice || 0).toString();
                
                html += '<tr style="border-bottom:1px solid #ddd;">';
                html += '<td style="padding:10px; text-align:right;">' + docName + '</td>';
                html += '<td style="padding:10px; text-align:right;">' + docSpecialty + '</td>';
                html += '<td style="padding:10px; text-align:right;">' + docPrice + '</td>';
                html += '<td style="padding:10px; text-align:center;"><button onclick="editDoctorSimple(\'' + doc.id + '\')" style="padding:5px 10px; background:#f39c12; color:white; border:none; cursor:pointer; border-radius:4px; margin:0 2px;">تعديل</button>';
                if (canDelete) {
                    html += '<button onclick="deleteDoctorSimple(\'' + doc.id + '\')" style="padding:5px 10px; background:#e74c3c; color:white; border:none; cursor:pointer; border-radius:4px; margin:0 2px;">حذف</button>';
                }
                html += '</td></tr>';
            });
        } else {
            html += '<tr><td colspan="4" style="padding:20px; text-align:center;">لا توجد أطباء</td></tr>';
        }
        
        html += '</table>';
        container.innerHTML = html;
        console.log('✅ تم تحديث الجدول بنجاح');
    } catch (err) {
        console.error('❌ خطأ في loadManageDoctors:', err);
    }
};

// ============================================
// دالة مراجعة الأرشيف
// ============================================

window.loadReviewArchive = function() {
    console.log("🔧 loadReviewArchive called");
    const container = document.getElementById('reviewArchiveContainer');
    
    if (!container) {
        console.error("❌ reviewArchiveContainer not found!");
        return;
    }
    
    const data = getData();
    let html = `<h2>📁 مراجعة الأرشيف</h2>`;
    
    // Get archived patients
    const archivedPatients = (data.patients || []).filter(p => p.isArchived);
    
    // Get unique dates from archived patients
    const uniqueDates = [...new Set(archivedPatients.map(p => {
        const date = p.createdAt ? p.createdAt.split('T')[0] : '';
        return date;
    }).filter(d => d))];
    uniqueDates.sort().reverse(); // الأحدث أولاً
    
    console.log("✅ مرضى مؤرشفين:", archivedPatients.length);
    console.log("✅ تواريخ فريدة:", uniqueDates);
    
    if (uniqueDates.length === 0) {
        html += `<p style="color: #999; padding: 20px;">لا يوجد أرشيف</p>`;
    } else {
        html += `<div style="margin: 20px 0;">`;
        html += `<select id="archiveDate" onchange="window.loadArchiveData()" style="padding:10px; margin:10px 0; width: 200px;">`;
        html += `<option value="">اختر تاريخ</option>`;
        uniqueDates.forEach(date => {
            if (date) html += `<option value="${date}">${date}</option>`;
        });
        html += `</select>`;
        if (uniqueDates.length > 0) {
            html += `<button class="btn btn-danger" onclick="window.deleteAllArchive()" style="margin: 10px;">حذف الكل</button>`;
        }
        html += `</div>`;
    }
    
    html += `<div id="archiveContent"></div>`;
    
    container.innerHTML = html;
    console.log("✅ Archive HTML inserted - تواريخ فريدة:", uniqueDates);
};

window.loadArchiveData = function() {
    const data = getData();
    const selectedDate = document.getElementById('archiveDate').value;
    
    if (!selectedDate) return;
    
    // Get archived patients for this date
    const allPatients = (data.patients || []).filter(p => p.isArchived && p.createdAt && p.createdAt.startsWith(selectedDate));
    
    // Get archived expenses for this date
    const allExpenses = (data.expenses || []).filter(e => e.isArchived && e.createdAt && e.createdAt.startsWith(selectedDate));
    
    const content = document.getElementById('archiveContent');
    
    let html = `<div class="card" style="margin-top: 20px;">`;
    html += `<div class="card-header">
                <h3>بيانات يوم ${selectedDate}</h3>
                <button class="btn btn-danger btn-small" onclick="window.deleteArchiveDate('${selectedDate}')">
                    حذف هذا الأرشيف
                </button>
            </div>`;
    
    // Show patients
    html += `<h4>المرضى (${allPatients.length})</h4>`;
    if (allPatients.length > 0) {
        html += `<div class="table-container">
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background: #f0f0f0;">
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">الاسم</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">العمر</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">الجوال</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">الخدمات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${allPatients.map(patient => `
                                <tr>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${patient.name}</td>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${patient.age}</td>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${patient.phone}</td>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${(patient.services || []).map(s => s.name).join(', ')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>`;
    } else {
        html += `<p style="color: #999;">لا توجد بيانات مرضى</p>`;
    }
    
    // Show expenses
    html += `<h4 style="margin-top: 20px;">المصروفات (${allExpenses.length})</h4>`;
    if (allExpenses.length > 0) {
        html += `<div class="table-container">
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead>
                            <tr style="background: #f0f0f0;">
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">البيان</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">المبلغ</th>
                                <th style="padding: 10px; border: 1px solid #ddd; text-align: right;">الملاحظات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${allExpenses.map(expense => `
                                <tr>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${expense.name}</td>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${expense.amount} ريال</td>
                                    <td style="padding: 10px; border: 1px solid #ddd;">${expense.notes || '-'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>`;
    } else {
        html += `<p style="color: #999;">لا توجد مصروفات</p>`;
    }
    
    html += `</div>`;
    content.innerHTML = html;
    console.log("📊 عرض أرشيف: " + selectedDate + " - المرضى: " + allPatients.length + " - المصروفات: " + allExpenses.length);
};

window.deleteArchiveDate = function(date) {
    if (!confirm('هل أنت متأكد من حذف أرشيف هذا اليوم؟')) return;
    
    try {
        const data = getData();
        
        // Remove archived patients for this date
        data.patients = (data.patients || []).filter(p => !(p.isArchived && p.createdAt && p.createdAt.startsWith(date)));
        
        // Remove archived expenses for this date
        data.expenses = (data.expenses || []).filter(e => !(e.isArchived && e.createdAt && e.createdAt.startsWith(date)));
        
        updateFastData(data);
        
        window.loadReviewArchive();
        alert('تم حذف الأرشيف بنجاح');
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

window.deleteAllArchive = function() {
    if (!confirm('هل أنت متأكد من حذف جميع البيانات المؤرشفة؟ لن تتمكن من التراجع عن هذا الإجراء.')) return;
    
    try {
        const data = getData();
        
        // Remove all archived patients
        data.patients = (data.patients || []).filter(p => !p.isArchived);
        
        // Remove all archived expenses
        data.expenses = (data.expenses || []).filter(e => !e.isArchived);
        
        updateFastData(data);
        
        window.loadReviewArchive();
        alert('تم حذف جميع البيانات المؤرشفة بنجاح');
    } catch (err) {
        alert('خطأ: ' + err.message);
    }
};

// ============================================
// دالة تعديل أسعار الخدمات
// ============================================

window.loadServicePrices = function() {
    console.log("🔧 loadServicePrices called");
    const container = document.getElementById('servicePricesContainer');
    
    if (!container) {
        console.error("❌ servicePricesContainer not found!");
        return;
    }
    
    // Load fresh data
    const rawData = localStorage.getItem('clinic-data');
    let data = {services: {}};
    if (rawData) {
        data = JSON.parse(rawData);
    }
    
    let html = `<h2>💵 تعديل أسعار الخدمات</h2>`;
    html += `<button onclick="window.showAddService()" style="padding:10px 20px; background:#1e7e95; color:white; border:none; border-radius:4px; cursor:pointer; margin:20px 0;">➕ إضافة خدمة</button>`;
    html += `<table style="width:100%; border-collapse:collapse; margin-top:20px;">`;
    html += `<tr style="background:#2c3e50; color:white;"><th style="padding:12px; border:1px solid #ddd; text-align:right;">الخدمة</th><th style="padding:12px; border:1px solid #ddd; text-align:right;">السعر</th><th style="padding:12px; border:1px solid #ddd; text-align:center;">الإجراءات</th></tr>`;
    
    const services = data.services || {};
    // Filter out examination service (معاينة) as it's managed in doctor management section
    const filteredServices = Object.entries(services).filter(([key, service]) => service.name !== 'معاينة');
    
    if (filteredServices.length > 0) {
        filteredServices.forEach(([key, service]) => {
            html += `<tr style="border-bottom:1px solid #ddd;">`;
            html += `<td style="padding:12px; border:1px solid #ddd;">${service.name}</td>`;
            html += `<td style="padding:12px; border:1px solid #ddd; text-align:right;">${service.price} ريال</td>`;
            html += `<td style="padding:12px; border:1px solid #ddd; text-align:center;"><button onclick="window.editServicePrice('${key}')" style="padding:8px 16px; background:#f39c12; color:white; border:none; border-radius:4px; cursor:pointer; margin:0 5px;">تعديل السعر</button><button onclick="window.deleteService('${key}')" style="padding:8px 16px; background:#e74c3c; color:white; border:none; border-radius:4px; cursor:pointer; margin:0 5px;">حذف</button></td>`;
            html += `</tr>`;
        });
    } else {
        html += `<tr><td colspan="3" style="padding:20px; border:1px solid #ddd; text-align:center;">لا توجد خدمات</td></tr>`;
    }
    
    html += `</table>`;
    
    container.innerHTML = html;
    console.log("✅ Services HTML inserted");
};

window.showAddService = function() {
    const modalId = 'serviceAddModal_' + Date.now();
    const nameId = 'addServiceName_' + Date.now();
    const priceId = 'addServicePrice_' + Date.now();
    const formId = 'addServiceForm_' + Date.now();
    
    const html = `
    <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:2000;" id="${modalId}">
        <div style="position:relative; background:white; border-radius:12px; padding:40px; width:90%; max-width:450px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <button style="position:absolute; top:15px; right:15px; width:35px; height:35px; background:#e74c3c; border:none; border-radius:50%; color:white; font-size:24px; cursor:pointer;" onclick="document.getElementById('${modalId}').remove();">✕</button>
            
            <h2 style="text-align:right; margin:0 0 30px 0; color:#333; font-size:22px;">إضافة خدمة جديدة</h2>
            
            <form id="${formId}" style="display:flex; flex-direction:column; gap:20px;">
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">اسم الخدمة</label>
                    <input type="text" id="${nameId}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">السعر (ريال)</label>
                    <input type="number" id="${priceId}" required min="0" style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <button type="submit" style="width:100%; padding:14px; background:#1e7e95; color:white; border:none; border-radius:6px; font-size:16px; font-weight:600; cursor:pointer; margin-top:10px;">حفظ الخدمة</button>
            </form>
        </div>
    </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    
    const form = document.getElementById(formId);
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const data = getData();
            const serviceKey = 'service_' + Date.now();
            
            const serviceName = document.getElementById(nameId).value.trim();
            const servicePrice = parseFloat(document.getElementById(priceId).value);
            
            data.services[serviceKey] = {
                name: serviceName,
                price: servicePrice
            };
            
            updateFastData(data);
            document.getElementById(modalId).remove();
            
            setTimeout(() => {
                window.loadServicePrices();
            }, 100);
        });
    }
};

window.editServicePrice = function(serviceKey) {
    const data = getData();
    const service = data.services[serviceKey];
    
    if (!service) return;
    
    const modalId = 'serviceEditModal_' + Date.now();
    const nameId = 'editServiceName_' + Date.now();
    const priceId = 'editServicePrice_' + Date.now();
    const formId = 'editServiceForm_' + Date.now();
    
    const html = `
    <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:2000;" id="${modalId}">
        <div style="position:relative; background:white; border-radius:12px; padding:40px; width:90%; max-width:450px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <button style="position:absolute; top:15px; right:15px; width:35px; height:35px; background:#e74c3c; border:none; border-radius:50%; color:white; font-size:24px; cursor:pointer;" onclick="document.getElementById('${modalId}').remove();">✕</button>
            
            <h2 style="text-align:right; margin:0 0 30px 0; color:#333; font-size:22px;">تعديل بيانات الخدمة</h2>
            
            <form id="${formId}" style="display:flex; flex-direction:column; gap:20px;">
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">اسم الخدمة</label>
                    <input type="text" id="${nameId}" value="${service.name}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">السعر (ريال)</label>
                    <input type="number" id="${priceId}" value="${service.price}" required min="0" style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <button type="submit" style="width:100%; padding:14px; background:#1e7e95; color:white; border:none; border-radius:6px; font-size:16px; font-weight:600; cursor:pointer; margin-top:10px;">حفظ التعديلات</button>
            </form>
        </div>
    </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    
    const form = document.getElementById(formId);
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const newName = document.getElementById(nameId).value.trim();
            const newPrice = parseFloat(document.getElementById(priceId).value);
            service.name = newName;
            service.price = newPrice;
            
            updateFastData(data);
            document.getElementById(modalId).remove();
            
            setTimeout(() => {
                window.loadServicePrices();
            }, 100);
        });
    }
};

// ============================================
// دالة إدارة المختبرات والفحوصات
// ============================================

window.loadManageLabs = function() {
    console.log("🔧 loadManageLabs called");
    const container = document.getElementById('labsListContainer');
    
    if (!container) {
        console.error("❌ labsListContainer not found!");
        return;
    }
    
    // Load fresh data
    const rawData = localStorage.getItem('clinic-data');
    let data = {labTests: []};
    if (rawData) {
        data = JSON.parse(rawData);
    }
    
    let html = `<h2>🔬 إدارة المختبرات</h2>`;
    html += `<p style="color:#666; margin-bottom:15px;">إضافة وتعديل بيانات الفحوصات المختبرية</p>`;
    html += `<button onclick="window.showAddLabTest()" style="padding:10px 20px; background:#1e7e95; color:white; border:none; border-radius:4px; cursor:pointer; margin:20px 0;">➕ إضافة فحص جديد</button>`;
    html += `<table style="width:100%; border-collapse:collapse; margin-top:20px;">`;
    html += `<tr style="background:#2c3e50; color:white;"><th style="padding:12px; border:1px solid #ddd; text-align:right;">اسم الفحص</th><th style="padding:12px; border:1px solid #ddd; text-align:right;">السعر</th><th style="padding:12px; border:1px solid #ddd; text-align:center;">الإجراءات</th></tr>`;
    
    const labTests = data.labTests || [];
    if (labTests.length > 0) {
        labTests.forEach(test => {
            html += `<tr style="border-bottom:1px solid #ddd;">`;
            html += `<td style="padding:12px; border:1px solid #ddd;">${test.name}</td>`;
            html += `<td style="padding:12px; border:1px solid #ddd; text-align:right;">${test.price} ريال</td>`;
            html += `<td style="padding:12px; border:1px solid #ddd; text-align:center;"><button onclick="window.editLabPrice('${test.id}')" style="padding:8px 16px; background:#f39c12; color:white; border:none; border-radius:4px; cursor:pointer; margin:0 5px;">تعديل</button><button onclick="window.deleteLabTest('${test.id}')" style="padding:8px 16px; background:#e74c3c; color:white; border:none; border-radius:4px; cursor:pointer; margin:0 5px;">حذف</button></td>`;
            html += `</tr>`;
        });
    } else {
        html += `<tr><td colspan="3" style="padding:20px; border:1px solid #ddd; text-align:center;">لا توجد فحوصات</td></tr>`;
    }
    
    html += `</table>`;
    
    container.innerHTML = html;
    console.log("✅ Labs HTML inserted");
};

window.showAddLabTest = function() {
    const modalId = 'labAddModal_' + Date.now();
    const nameId = 'addLabName_' + Date.now();
    const priceId = 'addLabPrice_' + Date.now();
    const formId = 'addLabForm_' + Date.now();
    
    const html = `
    <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:2000;" id="${modalId}">
        <div style="position:relative; background:white; border-radius:12px; padding:40px; width:90%; max-width:450px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <button style="position:absolute; top:15px; right:15px; width:35px; height:35px; background:#e74c3c; border:none; border-radius:50%; color:white; font-size:24px; cursor:pointer;" onclick="document.getElementById('${modalId}').remove();">✕</button>
            
            <h2 style="text-align:right; margin:0 0 30px 0; color:#333; font-size:22px;">إضافة فحص جديد</h2>
            
            <form id="${formId}" style="display:flex; flex-direction:column; gap:20px;">
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">اسم الفحص</label>
                    <input type="text" id="${nameId}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">السعر (ريال)</label>
                    <input type="number" id="${priceId}" required min="0" style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <button type="submit" style="width:100%; padding:14px; background:#1e7e95; color:white; border:none; border-radius:6px; font-size:16px; font-weight:600; cursor:pointer; margin-top:10px;">حفظ الفحص</button>
            </form>
        </div>
    </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    
    const form = document.getElementById(formId);
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const data = getData();
            
            const newTest = {
                id: 'lab_' + Date.now(),
                name: document.getElementById(nameId).value.trim(),
                price: parseFloat(document.getElementById(priceId).value)
            };
            
            if (!data.labTests) data.labTests = [];
            data.labTests.push(newTest);
            
            updateFastData(data);
            document.getElementById(modalId).remove();
            
            setTimeout(() => {
                window.loadManageLabs();
            }, 100);
        });
    }
};

window.editLabPrice = function(testId) {
    const data = getData();
    const test = data.labTests.find(t => t.id === testId);
    
    if (!test) return;
    
    const modalId = 'labEditModal_' + Date.now();
    const nameId = 'editLabName_' + Date.now();
    const priceId = 'editLabPrice_' + Date.now();
    const formId = 'editLabForm_' + Date.now();
    
    const html = `
    <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:2000;" id="${modalId}">
        <div style="position:relative; background:white; border-radius:12px; padding:40px; width:90%; max-width:450px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <button style="position:absolute; top:15px; right:15px; width:35px; height:35px; background:#e74c3c; border:none; border-radius:50%; color:white; font-size:24px; cursor:pointer;" onclick="document.getElementById('${modalId}').remove();">✕</button>
            
            <h2 style="text-align:right; margin:0 0 30px 0; color:#333; font-size:22px;">تعديل بيانات الفحص</h2>
            
            <form id="${formId}" style="display:flex; flex-direction:column; gap:20px;">
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">اسم الفحص</label>
                    <input type="text" id="${nameId}" value="${test.name}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">السعر (ريال)</label>
                    <input type="number" id="${priceId}" value="${test.price}" required min="0" style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <button type="submit" style="width:100%; padding:14px; background:#1e7e95; color:white; border:none; border-radius:6px; font-size:16px; font-weight:600; cursor:pointer; margin-top:10px;">حفظ التعديلات</button>
            </form>
        </div>
    </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    
    const form = document.getElementById(formId);
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const newName = document.getElementById(nameId).value.trim();
            const newPrice = parseFloat(document.getElementById(priceId).value);
            test.name = newName;
            test.price = newPrice;
            
            updateFastData(data);
            document.getElementById(modalId).remove();
            
            setTimeout(() => {
                window.loadManageLabs();
            }, 100);
        });
    }
};

window.editLabTest = function(testId) {
    window.editLabPrice(testId);
};

// ============================================
// دالة إرفاق مستمعي الأحداث للبطاقات
// ============================================

window.attachCardListeners = function() {
    // هذه الدالة يمكن استخدامها لإرفاق مستمعي الأحداث بالبطاقات إذا لزم الأمر
    console.log('✅ تم إرفاق مستمعي الأحداث للبطاقات');
};

// ============================================
// دالة تغيير كلمة المرور
// ============================================

window.loadChangePassword = function() {
    console.log("🔧 loadChangePassword called");
    const container = document.getElementById('changePasswordContainer');
    
    if (!container) {
        console.error("❌ changePasswordContainer not found!");
        return;
    }
    
    let html = `<h2>🔐 تغيير كلمة المرور</h2>`;
    html += `<form id="changePasswordForm" style="max-width: 400px;">`;
    html += `<div style="margin: 10px 0;">`;
    html += `<label>كلمة المرور الحالية:</label><br>`;
    html += `<input type="password" id="currentPassword" style="width:100%; padding:8px;" required>`;
    html += `</div>`;
    html += `<div style="margin: 10px 0;">`;
    html += `<label>كلمة المرور الجديدة:</label><br>`;
    html += `<input type="password" id="newPassword" style="width:100%; padding:8px;" required>`;
    html += `</div>`;
    html += `<div style="margin: 10px 0;">`;
    html += `<label>تأكيد كلمة المرور:</label><br>`;
    html += `<input type="password" id="confirmPassword" style="width:100%; padding:8px;" required>`;
    html += `</div>`;
    html += `<button type="submit" style="padding: 10px 20px; background: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer;">✅ تحديث</button>`;
    html += `</form>`;
    
    container.innerHTML = html;
    
    // ربط معالج النموذج
    setTimeout(() => {
        const form = document.getElementById('changePasswordForm');
        if (form) {
            form.addEventListener('submit', window.handleChangePassword);
        }
    }, 100);
    
    console.log("✅ Password form HTML inserted");
};

window.handleChangePassword = function(e) {
    e.preventDefault();
    
    const data = getData();
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    // التحقق من كلمة المرور الحالية
    if (currentPassword !== data.password) {
        alert('❌ كلمة المرور الحالية غير صحيحة');
        return;
    }
    
    // التحقق من تطابق كلمات المرور الجديدة
    if (newPassword !== confirmPassword) {
        alert('❌ كلمات المرور الجديدة غير متطابقة');
        return;
    }
    
    // التحقق من طول كلمة المرور
    if (newPassword.length < 4) {
        alert('⚠️ كلمة المرور يجب أن تكون أكثر من 4 أحرف');
        return;
    }
    
    // تحديث كلمة المرور
    data.password = newPassword;
    saveData(data);
    
    alert('✅ تم تغيير كلمة المرور بنجاح');
    document.getElementById('changePasswordForm').reset();
};

// ============================================
// دوال مساعدة للإعدادات
// ============================================

window.updatePassword = function() {
    try {
        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        
        const data = getData();
        
        // التحقق من كلمة المرور الحالية
        if (currentPassword !== data.password) {
            alert('❌ كلمة المرور الحالية غير صحيحة');
            return;
        }
        
        // التحقق من تطابق كلمات المرور الجديدة
        if (newPassword !== confirmPassword) {
            alert('❌ كلمات المرور الجديدة غير متطابقة');
            return;
        }
        
        // التحقق من طول كلمة المرور
        if (newPassword.length < 4) {
            alert('⚠️ كلمة المرور يجب أن تكون أكثر من 4 أحرف');
            return;
        }
        
        // تحديث كلمة المرور
        data.password = newPassword;
        updateFastData(data);
        
        alert('✅ تم تحديث كلمة المرور بنجاح');
        
        // مسح الحقول
        document.getElementById('currentPassword').value = '';
        document.getElementById('newPassword').value = '';
        document.getElementById('confirmPassword').value = '';
        
        console.log('✅ تم تحديث كلمة المرور');
    } catch (err) {
        console.error('❌ خطأ في تحديث كلمة المرور:', err);
        alert('❌ حدث خطأ: ' + err.message);
    }
};

window.deleteDoctor = function(doctorId) {
    if (doctorId === 'doc_default') {
        alert('❌ لا يمكن حذف الدكتور الافتراضي');
        return;
    }
    
    if (!confirm('هل أنت متأكد؟')) return;
    
    const data = getData();
    data.doctors = data.doctors.filter(d => d.id !== doctorId);
    updateFastData(data);
    setTimeout(() => {
        window.loadManageDoctors();
        // تحديث قائمة الأطباء في التقارير أيضاً
        if (window.updateReportDoctors) {
            window.updateReportDoctors();
        }
    }, 100);
};

window.addNewDoctorSimple = function() {
    const modalId = 'doctorAddModal_' + Date.now();
    const nameId = 'addDoctorName_' + Date.now();
    const specialtyId = 'addDoctorSpecialty_' + Date.now();
    const priceId = 'addDoctorPrice_' + Date.now();
    const formId = 'addDoctorFormModal_' + Date.now();
    
    const html = `
    <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:2000;" id="${modalId}">
        <div style="position:relative; background:white; border-radius:12px; padding:40px; width:90%; max-width:450px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <button style="position:absolute; top:15px; right:15px; width:35px; height:35px; background:#e74c3c; border:none; border-radius:50%; color:white; font-size:24px; cursor:pointer;" onclick="document.getElementById('${modalId}').remove();">✕</button>
            
            <h2 style="text-align:right; margin:0 0 30px 0; color:#333; font-size:22px;">إضافة دكتور جديد</h2>
            
            <form id="${formId}" style="display:flex; flex-direction:column; gap:20px;">
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">الاسم</label>
                    <input type="text" id="${nameId}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;" placeholder="د/ الاسم">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">التخصص</label>
                    <input type="text" id="${specialtyId}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;" placeholder="التخصص">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">سعر المعاينة</label>
                    <input type="number" id="${priceId}" required min="0" style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;" placeholder="100">
                </div>
                
                <button type="submit" style="width:100%; padding:14px; background:#1e7e95; color:white; border:none; border-radius:6px; font-size:16px; font-weight:600; cursor:pointer; margin-top:10px;">حفظ التعديلات</button>
            </form>
        </div>
    </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    
    const form = document.getElementById(formId);
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const data = getData();
            if (!data.doctors) data.doctors = [];
            
            const newName = document.getElementById(nameId).value.trim();
            const newSpecialty = document.getElementById(specialtyId).value.trim();
            const newPrice = parseFloat(document.getElementById(priceId).value);
            
            console.log('إضافة دكتور جديد:', {newName, newSpecialty, newPrice});
            
            const newDoctor = {
                id: 'doc_' + Date.now(),
                name: newName,
                specialty: newSpecialty,
                consultationPrice: newPrice,
                isDefault: false
            };
            
            data.doctors.push(newDoctor);
            
            console.log('البيانات بعد الإضافة:', data.doctors);
            
            updateFastData(data);
            document.getElementById(modalId).remove();
            
            // تأخير صغير للتأكد من الحفظ
            setTimeout(() => {
                window.loadManageDoctors();
                // تحديث قائمة الأطباء في التقارير أيضاً
                if (window.updateReportDoctors) {
                    window.updateReportDoctors();
                }
            }, 100);
        });
    }
};

window.editDoctorSimple = function(doctorId) {
    const data = getData();
    const doctor = data.doctors.find(d => d.id === doctorId);
    if (!doctor) return;
    
    const modalId = 'doctorEditModal_' + Date.now();
    const nameId = 'editDoctorName_' + Date.now();
    const specialtyId = 'editDoctorSpecialty_' + Date.now();
    const priceId = 'editDoctorPrice_' + Date.now();
    const formId = 'editDoctorFormModal_' + Date.now();
    
    const html = `
    <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; z-index:2000;" id="${modalId}">
        <div style="position:relative; background:white; border-radius:12px; padding:40px; width:90%; max-width:450px; box-shadow:0 10px 40px rgba(0,0,0,0.2);">
            <button style="position:absolute; top:15px; right:15px; width:35px; height:35px; background:#e74c3c; border:none; border-radius:50%; color:white; font-size:24px; cursor:pointer;" onclick="document.getElementById('${modalId}').remove();">✕</button>
            
            <h2 style="text-align:right; margin:0 0 30px 0; color:#333; font-size:22px;">تعديل بيانات الدكتور</h2>
            
            <form id="${formId}" style="display:flex; flex-direction:column; gap:20px;">
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">الاسم</label>
                    <input type="text" id="${nameId}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">التخصص</label>
                    <input type="text" id="${specialtyId}" required style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <div>
                    <label style="display:block; text-align:right; margin-bottom:8px; color:#666; font-weight:500;">سعر المعاينة</label>
                    <input type="number" id="${priceId}" required min="0" style="width:100%; padding:12px; border:1px solid #ddd; border-radius:6px; font-size:14px; box-sizing:border-box; text-align:right;">
                </div>
                
                <button type="submit" style="width:100%; padding:14px; background:#1e7e95; color:white; border:none; border-radius:6px; font-size:16px; font-weight:600; cursor:pointer; margin-top:10px;">حفظ التعديلات</button>
            </form>
        </div>
    </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', html);
    
    // ضع القيم بعد إنشاء العناصر
    const nameInput = document.getElementById(nameId);
    const specialtyInput = document.getElementById(specialtyId);
    const priceInput = document.getElementById(priceId);
    
    if (nameInput) nameInput.value = doctor.name || '';
    if (specialtyInput) specialtyInput.value = doctor.specialty || '';
    if (priceInput) priceInput.value = doctor.consultationPrice || 0;
    
    const form = document.getElementById(formId);
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const newName = document.getElementById(nameId).value.trim();
            const newSpecialty = document.getElementById(specialtyId).value.trim();
            const newPrice = parseFloat(document.getElementById(priceId).value);
            
            console.log('تحديث:', {newName, newSpecialty, newPrice});
            
            doctor.name = newName;
            doctor.specialty = newSpecialty;
            doctor.consultationPrice = newPrice;
            
            console.log('Doctor object بعد التحديث:', doctor);
            
            updateFastData(data);
            document.getElementById(modalId).remove();
            setTimeout(() => {
                window.loadManageDoctors();
                // تحديث قائمة الأطباء في التقارير أيضاً
                if (window.updateReportDoctors) {
                    window.updateReportDoctors();
                }
            }, 100);
        });
    }
};

window.deleteDoctorSimple = function(doctorId) {
    window.deleteDoctor(doctorId);
};

window.deleteService = function(serviceKey) {
    if (!confirm('هل أنت متأكد من حذف هذه الخدمة؟')) {
        return;
    }
    
    try {
        const data = getData();
        delete data.services[serviceKey];
        updateFastData(data);
        window.loadServicePrices();
    } catch (err) {
        console.error('❌ خطأ في حذف الخدمة:', err);
    }
};

window.deleteLabTest = function(testId) {
    if (!confirm('هل أنت متأكد من حذف هذا الفحص؟')) {
        return;
    }
    
    try {
        const data = getData();
        data.labTests = data.labTests.filter(t => t.id !== testId);
        updateFastData(data);
        window.loadManageLabs();
    } catch (err) {
        console.error('❌ خطأ في حذف الفحص:', err);
    }
};

// ============================================
// دوال إضافية لإدارة الأطباء
// ============================================

window.showAddDoctor = function() {};
window.editDoctor = function() {};
