# أفضل ممارسات Postgres من Supabase

دليل شامل لتحسين أداء Postgres، تحافظ عليه Supabase. فيه قواعد في 8 فئات، مرتبة حسب أثرها، عشان توجّه تحسين الاستعلامات وتصميم الجداول آليًا.

## متى تستخدمه

ارجع لهالإرشادات لما:
- تكتب استعلامات SQL أو تصمم الجداول
- تضيف فهارس أو تحسّن الاستعلامات
- تراجع مشاكل أداء قاعدة البيانات
- تضبط تجميع الاتصالات (connection pooling) أو التوسع
- تحسّن الاستفادة من مزايا خاصة بـ Postgres
- تشتغل على أمان مستوى الصف (RLS)

## فئات القواعد حسب الأولوية

| الأولوية | الفئة | الأثر | البادئة |
|----------|----------|--------|--------|
| 1 | أداء الاستعلامات | حرج | `query-` |
| 2 | إدارة الاتصالات | حرج | `conn-` |
| 3 | الأمان وRLS | حرج | `security-` |
| 4 | تصميم الجداول | عالي | `schema-` |
| 5 | التزامن والأقفال | متوسط إلى عالي | `lock-` |
| 6 | أنماط الوصول للبيانات | متوسط | `data-` |
| 7 | المراقبة والتشخيص | منخفض إلى متوسط | `monitor-` |
| 8 | مزايا متقدمة | منخفض | `advanced-` |

## طريقة الاستخدام

اقرأ ملفات القواعد كل وحدة لحالها للشرح المفصل وأمثلة SQL:

```
references/query-missing-indexes.md
references/query-partial-indexes.md
references/_sections.md
```

كل ملف قاعدة فيه:
- شرح مختصر ليش هي مهمة
- مثال SQL غلط مع شرحه
- مثال SQL صح مع شرحه
- مخرجات EXPLAIN أو أرقام (اختياري)
- سياق ومراجع إضافية
- ملاحظات خاصة بـ Supabase (إذا تنطبق)

## المراجع

- https://www.postgresql.org/docs/current/
- https://supabase.com/docs
- https://wiki.postgresql.org/wiki/Performance_Optimization
- https://supabase.com/docs/guides/database/overview
- https://supabase.com/docs/guides/auth/row-level-security
