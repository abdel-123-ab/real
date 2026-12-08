const jsonServer = require("json-server");
const server = jsonServer.create();
const router = jsonServer.router("db.json");
const middlewares = jsonServer.defaults();

server.use(middlewares);
server.use(jsonServer.bodyParser);

// 1. توليد id رقمي متسلسل ووضعه في أول الكائن عند الإضافة (POST)
server.use((req, res, next) => {
  if (req.method === "POST") {
    const resource = req.path.replace(/^\//, "").split("/")[0];
    const items = router.db.get(resource).value();

    let nextId = 1;
    if (Array.isArray(items) && items.length > 0) {
      const maxId = Math.max(...items.map((item) => Number(item.id) || 0));
      nextId = maxId + 1;
    }

    const { id, ...rest } = req.body;
    req.body = { id: id !== undefined ? id : nextId, ...rest };
  }
  next();
});

// 2. فحص البيانات ومنع التكرار قبل الحفظ (400 & 409)
server.use((req, res, next) => {
  if (req.method === "POST" || req.method === "PUT") {
    const { title, price } = req.body;

    if (!title || title.trim() === "") {
      return res.status(400).json({ message: "اسم المنتج مطلوب من السيرفر" });
    }
    if (title.trim().length < 3) {
      return res.status(400).json({ message: "اسم المنتج يجب أن يكون 3 أحرف على الأقل" });
    }
    if (price === undefined || price === "" || isNaN(Number(price))) {
      return res.status(400).json({ message: "السعر يجب أن يكون رقماً صحيحاً" });
    }
    if (Number(price) <= 0) {
      return res.status(400).json({ message: "السعر يجب أن يكون أكبر من صفر" });
    }

    // منع تكرار اسم المنتج عند الإضافة الجديدة (POST)
    if (req.method === "POST") {
      const resource = req.path.replace(/^\//, "").split("/")[0];
      const items = router.db.get(resource).value() || [];
      const exists = items.some(
        (item) => item.title && item.title.trim().toLowerCase() === title.trim().toLowerCase()
      );
      if (exists) {
        return res.status(409).json({ message: "هذا المنتج موجود مسبقاً في قاعدة البيانات" });
      }
    }
  }
  next();
});

// 3. تخصيص رسائل النجاح وأخطاء 404 و 500
router.render = (req, res) => {
  // خطأ 404: العنصر غير موجود
  if (res.statusCode === 404) {
    return res.status(404).json({ message: "المنتج غير موجود في قاعدة البيانات" });
  }

  // خطأ 500: مشكلة في السيرفر
  if (res.statusCode >= 500) {
    return res.status(500).json({ message: "حدث خطأ داخلي في السيرفر، يرجى المحاولة لاحقاً" });
  }

  // نجاح الإضافة (POST -> 201): إرجاع الرسالة + بيانات المنتج الجديد لـ Redux
  if (req.method === "POST" && res.statusCode === 201) {
    return res.status(201).json({
      message: "تمت إضافة المنتج بنجاح",
      data: res.locals.data,
    });
  }

  // نجاح التعديل (PUT أو PATCH -> 200)
  if ((req.method === "PUT" || req.method === "PATCH") && res.statusCode === 200) {
    return res.status(200).json({
      message: "تم تعديل المنتج بنجاح",
      data: res.locals.data,
    });
  }

  // نجاح الحذف (DELETE -> 200)
  if (req.method === "DELETE" && res.statusCode === 200) {
    return res.status(200).json({
      message: "تم حذف المنتج بنجاح",
       data: res.locals.data,
    });
  }

  // في حالة GET (جلب البيانات) تُرجع المصفوفة كما هي
  res.jsonp(res.locals.data);
};

server.use(router);

// 4. تشغيل السيرفر على المنفذ المحلي أو المنفذ الذي يحدده Render
const port = process.env.PORT || 3000;
server.listen(port, () => {
  console.log(`JSON Server is running on port ${port}`);
});
