# ‎/code-review: مراجعة الكود

> إذا شفت رموز مؤقتة مو مألوفة أو تبغى تتأكد أي أدوات موصولة، شوف [CONNECTORS.md](../../CONNECTORS.md).

راجع تغييرات الكود بنظرة منظمة على الأمان والأداء والصحة وسهولة الصيانة.

## الاستخدام

```
/code-review <PR URL or file path>
```

راجع تغييرات الكود المعطاة: @$1

إذا ما فيه ملف أو رابط محدد، اسأل وش تراجع.

## طريقة العمل

```
┌─────────────────────────────────────────────────────────────────┐
│                      CODE REVIEW                                   │
├─────────────────────────────────────────────────────────────────┤
│  STANDALONE (always works)                                       │
│  ✓ Paste a diff, PR URL, or point to files                      │
│  ✓ Security audit (OWASP top 10, injection, auth)               │
│  ✓ Performance review (N+1, memory leaks, complexity)           │
│  ✓ Correctness (edge cases, error handling, race conditions)    │
│  ✓ Style (naming, structure, readability)                        │
│  ✓ Actionable suggestions with code examples                    │
├─────────────────────────────────────────────────────────────────┤
│  SUPERCHARGED (when you connect your tools)                      │
│  + Source control: Pull PR diff automatically                    │
│  + Project tracker: Link findings to tickets                     │
│  + Knowledge base: Check against team coding standards           │
└─────────────────────────────────────────────────────────────────┘
```

باختصار: بروحه يشتغل دايمًا (تلصق diff أو رابط PR أو تشير لملفات، ويفحص الأمان والأداء والصحة والأسلوب ويعطي اقتراحات بأمثلة كود). ولما توصل أدواتك يقدر يسحب الـdiff تلقائيًا، ويربط الملاحظات بالتذاكر، ويقارن بمعايير فريقك.

## جوانب المراجعة

### الأمان
- حقن SQL، وXSS، وCSRF
- ثغرات في التحقق من الهوية والصلاحيات
- أسرار أو بيانات دخول داخل الكود
- فك تسلسل غير آمن
- اجتياز المسارات (Path traversal)
- SSRF

### الأداء
- استعلامات N+1
- حجز ذاكرة بدون داعي
- التعقيد الخوارزمي (O(n²) في المسارات الساخنة)
- فهارس ناقصة في قاعدة البيانات
- استعلامات أو حلقات بدون حد
- تسرب الموارد

### الصحة
- الحالات الحدية (مدخل فاضي، null، تجاوز السعة)
- حالات السباق ومشاكل التزامن
- التعامل مع الأخطاء وتمريرها
- أخطاء الفرق بواحد (off-by-one)
- سلامة الأنواع

### سهولة الصيانة
- وضوح التسمية
- مسؤولية وحدة لكل جزء
- التكرار
- تغطية الاختبارات
- توثيق المنطق اللي مو واضح

## المخرجات

```markdown
## Code Review: [PR title or file]

### Summary
[1-2 sentence overview of the changes and overall quality]

### Critical Issues
| # | File | Line | Issue | Severity |
|---|------|------|-------|----------|
| 1 | [file] | [line] | [description] | 🔴 Critical |

### Suggestions
| # | File | Line | Suggestion | Category |
|---|------|------|------------|----------|
| 1 | [file] | [line] | [description] | Performance |

### What Looks Good
- [Positive observations]

### Verdict
[Approve / Request Changes / Needs Discussion]
```

## إذا الموصّلات متوفرة

إذا **~~source control** (إدارة الكود) موصول:
- اسحب diff الـPR تلقائيًا من الرابط
- افحص حالة CI ونتائج الاختبارات

إذا **~~project tracker** (متابعة المشاريع) موصول:
- اربط الملاحظات بالتذاكر المرتبطة
- تأكد إن الـPR يحقق المتطلبات المذكورة

إذا **~~knowledge base** (قاعدة المعرفة) موصولة:
- قارن التغييرات بمعايير الكود وأدلة الأسلوب حق الفريق

## نصايح

1. **عطِ سياق**: "هذا مسار ساخن" أو "هذا يتعامل مع بيانات شخصية" يساعدني أركز.
2. **حدد اهتمامك**: "ركز على الأمان" يضيّق المراجعة.
3. **أرفق الاختبارات**: أفحص تغطية الاختبارات وجودتها بعد.
