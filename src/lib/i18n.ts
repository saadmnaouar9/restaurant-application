export type Locale = "fr" | "ar" | "en";
export const LOCALES: { code: Locale; label: string }[] = [
  { code: "fr", label: "Français" },
  { code: "ar", label: "العربية" },
  { code: "en", label: "English" },
];
type D = Record<string, string>;
const en: D = {
  "login.hello": "Welcome back",
  "tbl.AVAILABLE": "Available", "tbl.OCCUPIED": "Occupied", "tbl.RESERVED": "Reserved",
  "nav.dashboard": "Dashboard", "nav.pos": "POS / Cashier", "nav.kitchen": "Kitchen", "nav.menu": "Menu & QR", "nav.tables": "Tables", "nav.orders": "Orders", "nav.inventory": "Inventory", "nav.products": "Dishes", "nav.customers": "Customers", "nav.employees": "Employees", "nav.reports": "Reports", "nav.settings": "Settings", "nav.admin": "Administration",
  "common.save": "Save", "common.cancel": "Cancel", "common.add": "Add", "common.edit": "Edit", "common.delete": "Delete", "common.search": "Search…", "common.total": "Total", "common.name": "Name", "common.price": "Price", "common.status": "Status", "common.actions": "Actions", "common.logout": "Sign out", "common.none": "Nothing here yet", "common.phone": "Phone", "common.email": "Email", "common.notes": "Notes", "common.date": "Date", "common.quantity": "Quantity", "common.print": "Print", "common.close": "Close", "common.yes": "Yes", "common.no": "No", "common.available": "Available", "common.unavailable": "Unavailable",
  "status.PENDING": "Pending", "status.PREPARING": "Preparing", "status.READY": "Ready", "status.COMPLETED": "Completed", "status.CANCELLED": "Cancelled",
  "type.DINE_IN": "Dine-in", "type.TAKEAWAY": "Takeaway", "type.DELIVERY": "Delivery",
  "pay.CASH": "Cash", "pay.CARD": "Card", "pay.UNPAID": "Unpaid", "pay.PARTIAL": "Partial", "pay.PAID": "Paid",
  "dash.title": "Dashboard", "dash.sales": "Total sales", "dash.orders": "Orders", "dash.today": "Today's revenue", "dash.avg": "Average order", "dash.popular": "Popular dishes", "dash.recent": "Recent orders", "dash.chart": "Revenue (last 14 days)", "dash.status": "Order status", "dash.welcome": "Welcome back",
  "login.title": "Sign in to RestoFlow", "login.submit": "Sign in", "login.password": "Password", "login.demo": "Demo accounts",
  "pos.cart": "Current order", "pos.empty": "Cart is empty", "pos.subtotal": "Subtotal", "pos.discount": "Discount", "pos.tax": "Tax", "pos.send": "Send to kitchen", "pos.pay": "Pay now", "pos.table": "Table", "pos.customer": "Customer", "pos.note": "Order note",
  "kds.title": "Kitchen display", "kds.sound": "Sound", "kds.start": "Start", "kds.ready": "Mark ready", "kds.complete": "Complete", "kds.all": "All stations",
  "inv.low": "Low stock", "reports.title": "Reports", "settings.title": "Settings",
};
const fr: D = {
  "login.hello": "Bon retour",
  "tbl.AVAILABLE": "Libre", "tbl.OCCUPIED": "Occupée", "tbl.RESERVED": "Réservée",
  "nav.dashboard": "Tableau de bord", "nav.pos": "Caisse / POS", "nav.kitchen": "Cuisine", "nav.menu": "Menu & QR", "nav.tables": "Tables", "nav.orders": "Commandes", "nav.inventory": "Stock", "nav.products": "Plats", "nav.customers": "Clients", "nav.employees": "Employés", "nav.reports": "Rapports", "nav.settings": "Paramètres", "nav.admin": "Administration",
  "common.save": "Enregistrer", "common.cancel": "Annuler", "common.add": "Ajouter", "common.edit": "Modifier", "common.delete": "Supprimer", "common.search": "Rechercher…", "common.total": "Total", "common.name": "Nom", "common.price": "Prix", "common.status": "Statut", "common.actions": "Actions", "common.logout": "Déconnexion", "common.none": "Rien pour le moment", "common.phone": "Téléphone", "common.email": "E-mail", "common.notes": "Notes", "common.date": "Date", "common.quantity": "Quantité", "common.print": "Imprimer", "common.close": "Fermer", "common.yes": "Oui", "common.no": "Non", "common.available": "Disponible", "common.unavailable": "Indisponible",
  "status.PENDING": "En attente", "status.PREPARING": "En préparation", "status.READY": "Prêt", "status.COMPLETED": "Terminé", "status.CANCELLED": "Annulé",
  "type.DINE_IN": "Sur place", "type.TAKEAWAY": "À emporter", "type.DELIVERY": "Livraison",
  "pay.CASH": "Espèces", "pay.CARD": "Carte", "pay.UNPAID": "Impayé", "pay.PARTIAL": "Partiel", "pay.PAID": "Payé",
  "dash.title": "Tableau de bord", "dash.sales": "Ventes totales", "dash.orders": "Commandes", "dash.today": "Revenu du jour", "dash.avg": "Panier moyen", "dash.popular": "Plats populaires", "dash.recent": "Commandes récentes", "dash.chart": "Revenus (14 derniers jours)", "dash.status": "Statut des commandes", "dash.welcome": "Bon retour",
  "login.title": "Connexion à RestoFlow", "login.submit": "Se connecter", "login.password": "Mot de passe", "login.demo": "Comptes de démo",
  "pos.cart": "Commande en cours", "pos.empty": "Panier vide", "pos.subtotal": "Sous-total", "pos.discount": "Remise", "pos.tax": "Taxe", "pos.send": "Envoyer en cuisine", "pos.pay": "Encaisser", "pos.table": "Table", "pos.customer": "Client", "pos.note": "Note de commande",
  "kds.title": "Écran cuisine", "kds.sound": "Son", "kds.start": "Démarrer", "kds.ready": "Marquer prêt", "kds.complete": "Terminer", "kds.all": "Toutes stations",
  "inv.low": "Stock bas", "reports.title": "Rapports", "settings.title": "Paramètres",
};
const ar: D = {
  "login.hello": "مرحباً بعودتك",
  "tbl.AVAILABLE": "متاحة", "tbl.OCCUPIED": "مشغولة", "tbl.RESERVED": "محجوزة",
  "nav.dashboard": "لوحة التحكم", "nav.pos": "الصندوق", "nav.kitchen": "المطبخ", "nav.menu": "القائمة و QR", "nav.tables": "الطاولات", "nav.orders": "الطلبات", "nav.inventory": "المخزون", "nav.products": "الأطباق", "nav.customers": "الزبناء", "nav.employees": "الموظفون", "nav.reports": "التقارير", "nav.settings": "الإعدادات", "nav.admin": "الإدارة",
  "common.save": "حفظ", "common.cancel": "إلغاء", "common.add": "إضافة", "common.edit": "تعديل", "common.delete": "حذف", "common.search": "بحث…", "common.total": "المجموع", "common.name": "الاسم", "common.price": "السعر", "common.status": "الحالة", "common.actions": "إجراءات", "common.logout": "تسجيل الخروج", "common.none": "لا شيء بعد", "common.phone": "الهاتف", "common.email": "البريد", "common.notes": "ملاحظات", "common.date": "التاريخ", "common.quantity": "الكمية", "common.print": "طباعة", "common.close": "إغلاق", "common.yes": "نعم", "common.no": "لا", "common.available": "متوفر", "common.unavailable": "غير متوفر",
  "status.PENDING": "قيد الانتظار", "status.PREPARING": "قيد التحضير", "status.READY": "جاهز", "status.COMPLETED": "مكتمل", "status.CANCELLED": "ملغى",
  "type.DINE_IN": "في المطعم", "type.TAKEAWAY": "للأخذ", "type.DELIVERY": "توصيل",
  "pay.CASH": "نقداً", "pay.CARD": "بطاقة", "pay.UNPAID": "غير مدفوع", "pay.PARTIAL": "جزئي", "pay.PAID": "مدفوع",
  "dash.title": "لوحة التحكم", "dash.sales": "إجمالي المبيعات", "dash.orders": "الطلبات", "dash.today": "إيراد اليوم", "dash.avg": "متوسط الطلب", "dash.popular": "الأطباق الأكثر طلباً", "dash.recent": "آخر الطلبات", "dash.chart": "الإيرادات (آخر 14 يوماً)", "dash.status": "حالة الطلبات", "dash.welcome": "مرحباً بعودتك",
  "login.title": "تسجيل الدخول إلى RestoFlow", "login.submit": "دخول", "login.password": "كلمة المرور", "login.demo": "حسابات تجريبية",
  "pos.cart": "الطلب الحالي", "pos.empty": "السلة فارغة", "pos.subtotal": "المجموع الفرعي", "pos.discount": "خصم", "pos.tax": "ضريبة", "pos.send": "إرسال إلى المطبخ", "pos.pay": "الدفع", "pos.table": "الطاولة", "pos.customer": "الزبون", "pos.note": "ملاحظة الطلب",
  "kds.title": "شاشة المطبخ", "kds.sound": "الصوت", "kds.start": "ابدأ", "kds.ready": "جاهز", "kds.complete": "إنهاء", "kds.all": "كل المحطات",
  "inv.low": "مخزون منخفض", "reports.title": "التقارير", "settings.title": "الإعدادات",
};
export const DICTS: Record<Locale, D> = { en, fr, ar };
export const tr = (l: Locale, k: string) => DICTS[l]?.[k] ?? en[k] ?? k;
export const isRtl = (l: Locale) => l === "ar";
