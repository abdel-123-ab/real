const jsonServer = require("json-server");
const server = jsonServer.create();
const router = jsonServer.router("db.json");
const middlewares = jsonServer.defaults();

server.use(middlewares);
server.use(jsonServer.bodyParser);

// 1. توليد id رقمي متسلسل ووضعه في أول الكائن عند الإضافة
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
  } else if (req.method === "PUT" || req.method === "PATCH") {
    const urlId = req.path.replace(/^\//, "").split("/")[1];
    const { id, ...rest } = req.body;
    const finalId = id !== undefined ? id : Number(urlId) || urlId;

    if (finalId !== undefined && finalId !== "") {
      req.body = { id: finalId, ...rest };
    }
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

    // منع تكرار اسم المنتج عند الإضافة الجديدة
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

// 3. تخصيص رسائل النجاح والأخطاء (404, 500, 201, 200)
router.render = (req, res) => {
console.log("Method:", req.method);
  console.log("Path:", req.path);
  console.log("Status:", res.statusCode);
  
 if (res.statusCode === 404) {
    return res.json({ message: "المنتج غير موجود في قاعدة البيانات" });
  }
  if (res.statusCode >= 500) {
    return res.json({ message: "حدث خطأ داخلي في السيرفر، يرجى المحاولة لاحقاً" });
  }
  if (req.method === "POST" && res.statusCode === 201) {
    return res.json({
      message: "تمت إضافة المنتج بنجاح",
      data: res.locals.data,
    });
  }
  if ((req.method === "PUT" || req.method === "PATCH") && res.statusCode === 200) {
    return res.json({
      message: "تم تعديل المنتج بنجاح",
      data: res.locals.data,
    });
  }
  if (req.method === "DELETE" && res.statusCode === 200) {
    return res.json({
      message: "تم حذف المنتج بنجاح",
    });
  }

  // في حالة GET تُرجع المصفوفة كما هي
 // res.json(res.locals.data);
};

server.use(router);

// 4. تشغيل السيرفر
const port = process.env.PORT || 3000;
server.listen(port, () => {
  console.log(`JSON Server is running on port ${port}`);
});
