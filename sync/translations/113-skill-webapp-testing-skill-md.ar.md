# اختبار تطبيقات الويب

عشان تختبر تطبيقات الويب المحلية، اكتب سكربتات Playwright أصلية بـ Python.

**السكربتات المساعدة المتوفرة**:
- `scripts/with_server.py`: يدير تشغيل الخادم وإيقافه (يدعم أكثر من خادم)

**شغّل السكربتات دايمًا بـ `--help` أول** عشان تشوف طريقة الاستخدام. لا تقرأ الكود المصدري إلا بعد ما تجرب تشغيل السكربت وتلقى إن الحل المخصص ضروري فعلًا. هالسكربتات ممكن تكون كبيرة جدًا وتزحم نافذة السياق. هي موجودة عشان تستدعيها مباشرة كصندوق أسود، مو عشان تقرأها داخل السياق.

## شجرة القرار: اختيار الطريقة

```
User task → Is it static HTML?
    ├─ Yes → Read HTML file directly to identify selectors
    │         ├─ Success → Write Playwright script using selectors
    │         └─ Fails/Incomplete → Treat as dynamic (below)
    │
    └─ No (dynamic webapp) → Is the server already running?
        ├─ No → Run: python scripts/with_server.py --help
        │        Then use the helper + write simplified Playwright script
        │
        └─ Yes → Reconnaissance-then-action:
            1. Navigate and wait for networkidle
            2. Take screenshot or inspect DOM
            3. Identify selectors from rendered state
            4. Execute actions with discovered selectors
```

باختصار: إذا الصفحة HTML ثابتة، اقرأ الملف مباشرة وحدد المحددات (selectors) واكتب السكربت. وإذا تطبيق ديناميكي والخادم مو شغال، استخدم السكربت المساعد. وإذا الخادم شغال: استكشف أول (روح للصفحة وانتظر networkidle، وخذ لقطة أو افحص الـDOM، وحدد المحددات)، بعدين نفّذ.

## مثال: استخدام with_server.py

عشان تشغّل خادم، شغّل `--help` أول، بعدين استخدم المساعد:

**خادم واحد:**
```bash
python scripts/with_server.py --server "npm run dev" --port 5173 -- python your_automation.py
```

**أكثر من خادم (مثل الخلفية والواجهة):**
```bash
python scripts/with_server.py \
  --server "cd backend && python server.py" --port 3000 \
  --server "cd frontend && npm run dev" --port 5173 \
  -- python your_automation.py
```

عشان تكتب سكربت أتمتة، حط منطق Playwright بس (الخوادم تُدار تلقائيًا):
```python
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True) # Always launch chromium in headless mode
    page = browser.new_page()
    page.goto('http://localhost:5173') # Server already running and ready
    page.wait_for_load_state('networkidle') # CRITICAL: Wait for JS to execute
    # ... your automation logic
    browser.close()
```

## نمط «استكشف بعدين نفّذ»

1. **افحص الـDOM المعروض**:
   ```python
   page.screenshot(path='/tmp/inspect.png', full_page=True)
   content = page.content()
   page.locator('button').all()
   ```

2. **حدد المحددات** من نتائج الفحص

3. **نفّذ الإجراءات** بالمحددات اللي لقيتها

## خطأ شائع

❌ **لا** تفحص الـDOM قبل ما تنتظر `networkidle` في التطبيقات الديناميكية
✅ **انتظر** `page.wait_for_load_state('networkidle')` قبل الفحص

## أفضل الممارسات

- **استخدم السكربتات المرفقة كصندوق أسود**: عشان تنجز مهمة، شوف إذا وحدة من السكربتات في `scripts/` تساعد. هالسكربتات تتعامل مع مسارات عمل شائعة ومعقدة بشكل موثوق بدون ما تزحم نافذة السياق. استخدم `--help` عشان تشوف الاستخدام، بعدين استدعها مباشرة.
- استخدم `sync_playwright()` للسكربتات المتزامنة
- سكّر المتصفح دايمًا لما تخلص
- استخدم محددات وصفية: `text=` أو `role=` أو محددات CSS أو المعرّفات
- أضف انتظار مناسب: `page.wait_for_selector()` أو `page.wait_for_timeout()`

## ملفات مرجعية

- **examples/**: أمثلة على أنماط شائعة:
  - `element_discovery.py`: اكتشاف الأزرار والروابط وحقول الإدخال في الصفحة
  - `static_html_automation.py`: استخدام روابط file:// لملفات HTML المحلية
  - `console_logging.py`: التقاط سجلات الكونسول أثناء الأتمتة
