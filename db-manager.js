/**
 * مدير قاعدة البيانات المحلية
 * استخدام IndexedDB و localStorage للتخزين السريع بدون IPC
 */

class ClinicDatabase {
    constructor() {
        this.dbName = 'clinic-db';
        this.storeName = 'data';
        this.db = null;
        this.cache = null;
    }

    // تهيئة قاعدة البيانات
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, 1);

            request.onerror = () => {
                console.error('❌ خطأ في فتح IndexedDB');
                reject(request.error);
            };

            request.onsuccess = () => {
                this.db = request.result;
                console.log('✅ تم فتح قاعدة البيانات');
                
                // تحميل من localStorage أولاً (أسرع)
                this.loadFromLocalStorage();
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.storeName)) {
                    db.createObjectStore(this.storeName);
                    console.log('✅ تم إنشاء Object Store');
                }
            };
        });
    }

    // تحميل البيانات من localStorage (سريع جداً)
    loadFromLocalStorage() {
        try {
            const stored = localStorage.getItem('clinic-data');
            if (stored) {
                this.cache = JSON.parse(stored);
                console.log('✅ تم تحميل البيانات من localStorage');
            } else {
                this.initializeDefaultData();
            }
        } catch (error) {
            console.error('❌ خطأ في تحميل localStorage:', error);
            this.initializeDefaultData();
        }
    }

    // تهيئة البيانات الافتراضية
    initializeDefaultData() {
        this.cache = {
            timestamp: new Date().toISOString(),
            username: 'حسين',
            password: '1234',
            email: 'Doc-jameel@clinic.com',
            phone: '777023999',
            doctors: [
                { id: 'doc_default', name: 'د/ جميل الخالدي', specialty: 'جراحة عامة', consultationPrice: 2004, isDefault: true }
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
            labTests: [
                { id: 'lab_1', name: 'فحص دم شامل', price: 1500 },
                { id: 'lab_2', name: 'فحص سكر', price: 5000 },
                { id: 'lab_3', name: 'فحص وظائف كلى', price: 1200 },
                { id: 'lab_4', name: 'فحص وظائف كبد', price: 1300 }
            ],
            patients: [],
            expenses: [],
            visits: [],
            archive: []
        };
        
        this.saveToLocalStorage();
    }

    // تحميل البيانات (فوري من الـ cache)
    async loadData() {
        return new Promise((resolve) => {
            setTimeout(() => {
                if (!this.cache) {
                    this.loadFromLocalStorage();
                }
                resolve(JSON.parse(JSON.stringify(this.cache)));
            }, 0);
        });
    }

    // حفظ البيانات
    async saveData(data) {
        return new Promise((resolve) => {
            try {
                // تحديث الـ cache
                this.cache = { ...this.cache, ...data };
                
                // حفظ في localStorage (سريع)
                this.saveToLocalStorage();
                
                // حفظ في IndexedDB أيضاً (نسخة احتياطية)
                setTimeout(() => {
                    this.saveToIndexedDB();
                }, 0);
                
                console.log('✅ تم حفظ البيانات بنجاح');
                resolve({ success: true });
            } catch (error) {
                console.error('❌ خطأ في الحفظ:', error);
                resolve({ success: false, error: error.message });
            }
        });
    }

    // حفظ في localStorage
    saveToLocalStorage() {
        try {
            localStorage.setItem('clinic-data', JSON.stringify(this.cache));
        } catch (error) {
            console.error('❌ خطأ في حفظ localStorage:', error);
        }
    }

    // حفظ في IndexedDB (نسخة احتياطية)
    saveToIndexedDB() {
        if (!this.db) return;
        
        try {
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            store.put(this.cache, 'clinic-data');
        } catch (error) {
            console.error('❌ خطأ في IndexedDB:', error);
        }
    }

    // إضافة مريض
    async addPatient(patient) {
        return new Promise((resolve) => {
            try {
                if (!this.cache.patients) this.cache.patients = [];
                this.cache.patients.push(patient);
                this.saveToLocalStorage();
                setTimeout(() => this.saveToIndexedDB(), 0);
                resolve({ success: true, id: patient.id });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }

    // تحديث مريض
    async updatePatient(patient) {
        return new Promise((resolve) => {
            try {
                if (!this.cache.patients) {
                    resolve({ success: false });
                    return;
                }
                
                const index = this.cache.patients.findIndex(p => p.id === patient.id);
                if (index !== -1) {
                    this.cache.patients[index] = { ...this.cache.patients[index], ...patient };
                    this.saveToLocalStorage();
                    setTimeout(() => this.saveToIndexedDB(), 0);
                }
                resolve({ success: true });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }

    // حذف مريض
    async deletePatient(patientId) {
        return new Promise((resolve) => {
            try {
                if (!this.cache.patients) {
                    resolve({ success: false });
                    return;
                }
                
                this.cache.patients = this.cache.patients.filter(p => p.id !== patientId);
                this.saveToLocalStorage();
                setTimeout(() => this.saveToIndexedDB(), 0);
                resolve({ success: true });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }

    // البحث عن مريض
    async searchPatients(query) {
        return new Promise((resolve) => {
            try {
                if (!this.cache.patients) {
                    resolve([]);
                    return;
                }
                
                const results = this.cache.patients.filter(p => 
                    p.name.includes(query) || 
                    (p.phone && p.phone.includes(query))
                );
                resolve(results);
            } catch (error) {
                resolve([]);
            }
        });
    }

    // إضافة نفقة
    async addExpense(expense) {
        return new Promise((resolve) => {
            try {
                if (!this.cache.expenses) this.cache.expenses = [];
                this.cache.expenses.push(expense);
                this.saveToLocalStorage();
                setTimeout(() => this.saveToIndexedDB(), 0);
                resolve({ success: true, id: expense.id });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }

    // إضافة زيارة
    async addVisit(visit) {
        return new Promise((resolve) => {
            try {
                if (!this.cache.visits) this.cache.visits = [];
                this.cache.visits.push(visit);
                this.saveToLocalStorage();
                setTimeout(() => this.saveToIndexedDB(), 0);
                resolve({ success: true, id: visit.id });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }

    // تنظيف البيانات الغير ضرورية
    async cleanup() {
        try {
            // حذف المرضى المكررين
            if (this.cache.patients) {
                const seen = new Set();
                this.cache.patients = this.cache.patients.filter(p => {
                    if (seen.has(p.id)) return false;
                    seen.add(p.id);
                    return true;
                });
                this.saveToLocalStorage();
            }
            console.log('✅ تم تنظيف البيانات');
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // تصدير البيانات
    async exportData() {
        return new Promise((resolve) => {
            try {
                const dataStr = JSON.stringify(this.cache, null, 2);
                const blob = new Blob([dataStr], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                resolve({ success: true, url, data: this.cache });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }

    // مسح جميع البيانات
    async clearAll() {
        return new Promise((resolve) => {
            try {
                localStorage.removeItem('clinic-data');
                this.initializeDefaultData();
                if (this.db) {
                    const transaction = this.db.transaction([this.storeName], 'readwrite');
                    transaction.objectStore(this.storeName).clear();
                }
                console.log('✅ تم مسح جميع البيانات');
                resolve({ success: true });
            } catch (error) {
                resolve({ success: false, error: error.message });
            }
        });
    }
}

// إنشاء instance عام
window.clinicDB = new ClinicDatabase();

// تهيئة قاعدة البيانات عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await window.clinicDB.init();
        console.log('✅ قاعدة البيانات جاهزة');
    } catch (error) {
        console.error('❌ خطأ في تهيئة البيانات:', error);
    }
});
