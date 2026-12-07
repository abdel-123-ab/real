const jsonServer = require("json-server");
const server = jsonServer.create();
const router = jsonServer.router("db.json");
const middlewares = jsonServer.defaults();

server.use(middlewares);
server.use(jsonServer.bodyParser);

// توليد id رقمي متسلسل ووضعه في أول الكائن
server.use((req, res, next) => {
  if (req.method === "POST") {
    // استخراج اسم المجموعة من الرابط (مثلاً: /products تصبح products)
    const resource = req.path.replace(/^\//, "").split("/")[0];
    const items = router.db.get(resource).value();

    let nextId = 1;
    if (Array.isArray(items) && items.length > 0) {
      // البحث عن أكبر رقم id موجود حالياً وإضافة 1 له
      const maxId = Math.max(...items.map((item) => Number(item.id) || 0));
      nextId = maxId + 1;
    }

    const { id, ...rest } = req.body;
    req.body = { id: id !== undefined ? id : nextId, ...rest };
  }
  next();
});

// 1. فحص البيانات وإرسال رسالة خطأ مخصصة من السيرفر (400)
server.use((req, res, next) => {
  if (req.method === "POST" || req.method === "PUT") {
    const { title, price } = req.body;

    if (!title || title.trim() === "") {
      return res.status(400).json({ message: "اسم المنتج مطلوب من السيرفر" });
    }
    if (!price || Number(price) <= 0) {
      return res.status(400).json({ message: "السعر يجب أن يكون أكبر من صفر" });
    }
  }
  next();
});

// 2. تخصيص رسالة خطأ 404 من السيرفر
router.render = (req, res) => {
  if (res.statusCode === 404) {
    return res.status(404).json({ message: "المنتج غير موجود في قاعدة البيانات" });
  }
 

  if (req.method === "POST" && res.statusCode === 201) {
    return res.status(201).json({
      message: "تمت إضافة المنتج بنجاح",
      data: res.locals.data,
    });
    
    res.jsonp(res.locals.data);
};

server.use(router);

// 3. تشغيل السيرفر على المنفذ الذي يحدده Render
const port = process.env.PORT || 3000;
server.listen(port, () => {
  console.log(`JSON Server is running on port ${port}`);
});
