# Каталог способов решения и записи по странам

Коды: ru Россия, uk England, cambridge, ib, us, il Израиль, lv Латвия, de Германия, es Испания. Уверенность: high официальный документ, medium учебники/методички, low распространённая практика.

## Резюме главных различий

1. Вычитание столбиком: РФ и US/UK учат «занимаем» (borrow/exchange/regroup). В Германии (Бавария) основной Abziehverfahren, но традиционный Ergänzungsverfahren с Erweiterung (то же, что «австрийский способ», equal additions) живёт в учебниках; в Испании чаще equal additions.
2. Умножение и деление: UK и US начинают с grid/box и partial products, затем long multiplication с нулём; РФ сразу столбик. Деление: РФ уголок, UK «bus stop» и long division, US standard algorithm, Германия запись «:».
3. Дроби: РФ общий знаменатель через НОК; US/UK часто произведение знаменателей и «бабочка»; деление везде через обратное число (keep change flip).
4. Проценты: РФ, Испания, Германия через пропорцию/regla de tres/Dreisatz; UK через множитель и 10%/5%/1%.
5. Квадратные уравнения: РФ дискриминант и Виета, Германия pq-Formel и abc-Formel, UK/IB completing the square, factorising и GDC; прямая: y = kx + b (РФ) vs y = mx + c (UK) vs point-slope (US).
6. Обозначения: десятичная запятая (РФ, LV, DE, ES, IL) vs точка (UK, US, IB, Cambridge); «:» vs «÷»; tg/ctg vs tan/cot; f′ vs dy/dx.

Ограничения: латвийские и израильские способы вычитания, деления, процентов не найдены в официальных документах за время исследования; для lv/il везде ставилась только пометка «известен», основной метод не утверждается.

## 1. Сложение и вычитание столбиком

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Сложение столбиком с переносом | ru;uk;cambridge;ib;us;il;lv;de;es | - | Числа записывают друг под другом по разрядам; складывают справа налево; если сумма в разряде больше 9, пишут единицы, а десяток переносят в следующий разряд (в РФ его часто пишут маленькой цифрой над следующим разрядом, в UK под чертой). | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | high |
| Вычитание столбиком: занимаем десяток | ru | il;lv;us;uk | Вычитают справа налево; если цифра сверху меньше нижней, «занимают» 1 из соседнего разряда слева (сверху ставят точку или зачёркивают, у соседа становится на 1 меньше, у текущей цифры прибавляется 10). Через нули (1000−7) занимание идёт по цепочке. | https://edsoo.ru/wp-content/uploads/2025/07/2025_noo_frp_matematika_1-4.pdf | medium |
| Вычитание столбиком: exchanging / decomposition | uk;cambridge;ib | us | Та же идея, но терминология другая: «exchange» (обмен): 1 сотня разменивается на 10 десятков, цифры зачёркивают и надписывают новые (6 → 5, 2 → 12). DfE/NCETM вводят это через разрядные модели (base ten, place value counters). | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | high |
| Вычитание: regrouping (standard algorithm) | us | uk;ib;cambridge | В CCSS требуется «standard algorithm» для сложения и вычитания многозначных (4.NBT.B.4). В записи совпадает с занимаем, но учат словом regroup: сначала моделями (блоки, стрелки разрядов), потом сокращённой записью. | https://www.thecorestandards.org/Math/Content/4/NBT/ | high |
| Вычитание: Abziehverfahren («отнимаем», с Entbündeln) | de | - | Как «занимаем»: вычитаемое вычитают из уменьшаемого слева-направо по разрядам вниз-вверх, при нехватке разряд «разбундливают» (1 Z = 10 E). В Баварии с 2000 г. обязательный Richtverfahren для начальной школы (по справочным материалам, сверять с ISB Lehrplan PLUS). | https://static.klett-lerntraining.de/grundschule/docs/925855_Erklaerung_bayerisches_Abziehverfahren.pdf | medium |
| Вычитание: Ergänzungsverfahren (дополнением) | - | de;es | Спрашивают «сколько надо прибавить к вычитаемому, чтобы получить уменьшаемое»: 7 + ? = 12, пишут 5 и 1 переносят к следующей цифре вычитаемого (техника Auffüllen/Erweiterung). Традиционный метод немецкой школы до реформ, в других землях и у части учителей остаётся; ряд учебников показывает оба. | https://maco.dzlm.de/sites/maco/files/handreichung_schriftliche_subtraktion_dzlm.pdf | medium |
| Вычитание «счётом вверх» (находим разность) | uk;cambridge | ib;us | Разность считают как расстояние на числовой прямой: от меньшего числа допрыгнуть до круглого, затем до большего (41−36: +4 до 40, +1 до 41, ответ 5). Рекомендуется в UK для близких чисел и для мысленного счёта. | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | medium |
| «Австрийский способ» (equal additions) | es | de | К уменьшаемому и вычитаемому прибавляют одно и то же число (10 в данном разряде), так что занимать не нужно: 52−38 → 62−48 (или 12−8, пишут «1» под следующей цифрой вычитаемого). Результат разности не меняется. В Австрии и Испании (restar «llevando») обычно основной; в Германии это Ergänzungsverfahren с Erweiterung. Для Латвии и Израиля данные не найдены, проверять по учебникам. | учебники/распространённая практика: Wikipedia: Subtraction; DZLM (Auffüllen/Erweiterungstechnik) | low |

## 2. Умножение многозначных

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Умножение столбиком с неполными произведениями (запись «лесенкой») | ru;il;lv;de;es;uk;cambridge | us;ib | Второй множитель пишут под первым; умножают на цифру единиц, затем на цифру десятков, второе произведение сдвигают на разряд влево (в РФ часто без дописывания нуля), складывают. | https://edsoo.ru/wp-content/uploads/2025/07/2025_noo_frp_matematika_1-4.pdf | medium |
| Long multiplication (с нулём в разряде единиц) | uk;cambridge;ib | us | Как столбик, но во второй строке пишут 0 в разряде единиц и затем умножают на десятки: видно, что умножаем на 20, а не на 2. NC (Y6): формальный письменный long multiplication на двузначное число. До этого допустимы grid/box. | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | high |
| Grid / box / area method | uk;cambridge;us | ib;de;es | Каждый множитель раскладывают по разрядам (23 = 20 + 3), рисуют таблицу, в клетках считают частичные произведения, затем складывают всё. CCSS (4.NBT.B.5) прямо требует area models/rectangular arrays как объяснение; в UK это ступень к long multiplication. | https://www.thecorestandards.org/Math/Content/4/NBT/ | high |
| Lattice (gelosia, решётка) | - | uk;us;cambridge | Квадратная сетка, в каждой клетке по диагонали пишут десятки и единицы произведения цифр; суммируют по диагоналям. Нигде не обязателен, встречается как альтернатива/заимствование в UK-школах. | учебники/распространённая практика: UK school calculation policies; NCETM упоминает как возможный | low |
| Partial products (по разрядам, развёрнуто) | us | uk;cambridge | Умножают каждый разряд на каждый разряд и записывают все частичные произведения отдельными строками (23×14 = 20×10 + 20×4 + 3×10 + 3×4), затем складывают. CCSS-совместимая стратегия «на основе разряда и свойств операций». | https://www.thecorestandards.org/Math/Content/4/NBT/ | high |
| Short multiplication (на однозначное) | uk;cambridge | - | Многозначное умножают на однозначное в одну строку, перенос пишут маленькой цифрой под ответом. NC: Y4-5. | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | high |

## 3. Деление

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Деление уголком (с записью промежуточных вычитаний) | ru | lv;il;es;ib;uk | Делитель пишут справа от уголка, частное под ним; подбирают цифру частного, умножают, вычитают из текущей части делимого, сносят следующую цифру. Все промежуточные произведения и разности пишут под уголком. | https://edsoo.ru/wp-content/uploads/2025/07/2025_noo_frp_matematika_1-4.pdf | medium |
| Short division «bus stop» | uk;cambridge | ib;us | Делимое под «автобусной остановкой», делитель слева; частное сверху, остаток переносят маленькой цифрой в следующий разряд, промежуточных вычитаний не пишут. NC: Y5-6 допускает short division для делителей до 12 и выше. | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | high |
| Long division (формальное деление на двузначное) | uk;cambridge | ib;us | Как деление уголком, но промежуточные вычитания пишут столбиком слева; часто выписывают таблицу кратных делителя (1×, 2×, 5×, 10×) сбоку. NC Y6: long division на двузначное. | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | high |
| Standard algorithm (деление, US) | us | ib | Делитель слева от «скобки», делимое под ней; цикл Divide, Multiply, Subtract, Bring down. CCSS 6.NS.B.2 требует standard algorithm для многозначных чисел. | https://www.thecorestandards.org/Math/Content/4/NBT/ | high |
| Partial quotients («блоки»; chunking) | us;uk | cambridge | Сколько раз делитель «помещается» в делимое: вычитают большие удобные кратные (10×, 5×, 1×), накапливая частное из кусков. В CCSS 4-5 класса как стратегия на разрядах; в UK chunking на числовой прямой как ступень к long division. | https://www.thecorestandards.org/Math/Content/4/NBT/ | high |
| Schriftliche Division: запись «:» в строку с вычитанием | de | es | Запись: 972 : 4 = 243; под делимым ведут подпись вычитаний (Zehntausender, Tausender, ... или по разрядам: 9:4=2 Rest 1; Rest 1 + 7 → 17:4 = 4 ...). Частное пишут справа от «=» без уголка; знак деления «:». | учебники/распространённая практика: немецкие учебники (Klett, Cornelsen) | low |
| División en «caja» (испанская запись) | es | - | Делимое слева, делитель в «окошке» справа, частное под делителем; каждый шаг: умножить, вычесть, «bajar» (снести) следующую цифру. Похоже на уголок РФ, но делитель справа от уголка, частное под ним; остаток подчёркивают. Знак деления в Испании в начальной школе чаще «:». | учебники/распространённая практика: учебники Santillana/Anaya/SM (LOMLOE) | low |

## 4. Дроби

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Сложение дробей через НОК (наименьший общий знаменатель) | ru;lv;il;de;es | uk;us;ib;cambridge | Находят НОК знаменателей, домножают числитель и знаменатель каждой дроби на дополнительный множитель, складывают числители, сокращают. Основной способ в РФ (ФРП 6 кл.: общий знаменатель). | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Общий знаменатель = произведение знаменателей | us;uk;cambridge | ru;il | a/b + c/d = (ad + cb)/bd; затем сократить. CCSS 5.NF.A.1 допускает любой общий знаменатель, в учебниках US часто это произведение. | https://www.thecorestandards.org/Math/Content/4/NBT/ | medium |
| «Бабочка» (крест-накрест) | - | us;uk;ib;ru | Числитель = a·d + c·b, знаменатель = b·d; стрелками «бабочкой» показывают умножения. Официально не требуется нигде, но популярна в США/UK/в РФ репетиторами. | учебники/распространённая практика: репетиторские источники | low |
| Деление дробей: умножить на обратную (переворот) | ru;uk;us;cambridge;ib;il;lv;de;es | - | a/b ÷ c/d = a/b · d/c. Обоснование: деление на c/d = умножение на обратное число. В США называют «keep, change, flip» (учителя), в РФ «делим, переворачиваем вторую». | https://www.thecorestandards.org/Math/Content/4/NBT/ | high |
| Деление дробей через общий знаменатель | - | us;uk | Приводят обе дроби к общему знаменателю и делят числители: a/c ÷ b/c = a ÷ b. Используется как объяснение «почему». | учебники/распространённая практика: Common Core grade 6 support; NCETM | low |
| Смешанные числа: перевод в неправильную дробь | ru;uk;us;il;lv;de;es;cambridge;ib | - | 2 3/5 = (2·5+3)/5 = 13/5, далее считать как дроби; ответ возвращают в смешанном виде, если требует программа. В РФ смешанные числа обязательны до 6 кл., в старших классах ответ обычно в неправильной дроби. | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Смешанные числа: целые и дробные части отдельно | uk;us | ru | Целые складывают отдельно, дробные отдельно, при необходимости выделяют целое. Допустимо при сложении/вычитании, не при умножении. | учебники/распространённая практика: UK/US начальная школа | low |

## 5. Проценты

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Проценты через пропорцию (правило трёх) | ru;il;lv;es;de | uk;us | 100% = число, x% = искомое: решают крест-накрест (x = число·p/100). Regla de tres (Испания), Dreisatz (Германия), тот же приём со схемой «если A → B, то C → ?». | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Dreisatz: через «единицу» (Einheit) | de | es | Три строки: Gegeben, на единицу (÷), на нужное (·). 5 кг стоят 12 €, 1 кг = 2,4 €, 8 кг = 19,2 €. | учебники/распространённая практика: Klett Mathematik Bayern | low |
| Regla de tres (простая прямая/обратная) | es | ru;il;lv | Таблица: A → B; C → x. Прямая: x = C·B/A; обратная: x = A·B/C. Часть программы по LOMLOE (proporcionalidad). | учебники/распространённая практика: учебники Испании (SM, Santillana) | low |
| Множитель (multiplier): ×1,2 / ×0,85 | uk;cambridge;ib | us;ru | Прибавить 20% = ×1,20; снизить на 15% = ×0,85; обратная задача = ÷ множитель. GCSE: обязательное, особенно сложный процент (compound = ×1,05ⁿ). | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |
| Проценты по частям (10%, 5%, 1%) | uk;cambridge | us | 15% от 80: 10% = 8, 5% = 4, итого 12. Для калькуляторного GCSE-paper 1 без калькулятора. Также «бар-модель» в UK начальной школе. | учебники/распространённая практика: GCSE non-calculator practice | low |
| Сложный процент: формула и множитель | uk;cambridge;ib;us | ru;il;lv;de;es | A = P(1+r)ⁿ. В IB, также TVM-солвер GDC; в GCSE, ×1,05ⁿ; в РФ, «по годам» либо формула Sn = S0(1+p/100)ⁿ в задачах на вклады. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |

## 6. Линейные уравнения

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Перенос слагаемого в другую часть со сменой знака | ru;lv;il | de;es | x + 5 = 9 → x = 9 − 5. Правило «переносим со сменой знака», стандартная формулировка учебников РФ; обоснование через свойства равенства. | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Метод весов: одно и то же с обеими частями | uk;cambridge;ib;us;de;es | ru;il | Вычитаем 5 из обеих частей, затем делим обе части на 2; каждая строка записывается с пометкой операции (−5, ÷2). Основной метод в GCSE/CCSS, показывает «show your working». | https://www.gov.uk/government/publications/national-curriculum-in-england-mathematics-programmes-of-study/national-curriculum-in-england-mathematics-programmes-of-study | medium |
| Решение «функциональной цепочкой» (flow diagram / обратные действия) | uk;cambridge | us | Рисуют цепочку действий над x (×3, +2 → 14) и идут обратно, применяя обратные операции. Ступень к balancing в KS3. | https://www.gov.uk/government/publications/national-curriculum-in-england-mathematics-programmes-of-study/national-curriculum-in-england-mathematics-programmes-of-study | low |
| Раскрыть скобки / домножить на НОК знаменателей | ru;uk;us;ib;cambridge;il;lv;de;es | - | Для уравнений со скобками и дробями: сначала убрать дроби умножением на общий знаменатель, раскрыть скобки, собрать подобные. | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |

## 7. Системы уравнений

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Метод подстановки | ru;lv;il;de;es | uk;us;ib;cambridge | Из одного уравнения выражаем одну переменную, подставляем в другое, получаем уравнение с одним неизвестным. Основной метод РФ (ФРП 7 кл.). | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Метод сложения / elimination | uk;us;cambridge;ib;il | ru;lv;de;es | Домножают уравнения, чтобы коэффициенты при одной переменной стали противоположными (или равными), складывают (вычитают) и получают одно уравнение. В GCSE «simultaneous equations» учат именно elimination. | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |
| Графический метод | ru;uk;cambridge;ib;us | il;lv;de;es | Строят графики обоих уравнений, ищут точку пересечения; в IB/Cambridge обязательна проверка на GDC. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |
| Матричный метод / GDC | ib | - | В IB AA/AI в системе можно решать на GDC (polysmlt, solver); матрицы A⁻¹b, в Further Maths A-level и IB AI HL. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |
| Нелинейные системы: подстановка → квадратное уравнение | ru;uk;cambridge;ib;us | - | Линейное уравнение выражают и подставляют в квадратное/окружность; получают квадратное уравнение. | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |

## 8. Квадратные уравнения

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Через дискриминант D = b² − 4ac | ru;lv;il;es;de;us;uk;cambridge;ib | - | Считают D, по знаку судят о числе корней, затем подставляют в формулу. Для чётного b в РФ есть формула с D₁ = (b/2)² − ac. В GCSE и IB термин «discriminant» встречается позже (A-level); в GCSE чаще просто «quadratic formula». | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| pq-Formel (приведённое уравнение x² + px + q = 0) | de | - | Делят уравнение на a, получают p и q и применяют x₁,₂ = −p/2 ± √((p/2)² − q). Основной метод немецкой школы (KMK/Bayern Sek I); в РФ аналог, формула для приведённого уравнения. | учебники/распространённая практика: немецкие учебники (Lambacher Schweizer) | low |
| abc-Formel (Mitternachtsformel, «миднайт») | de | - | x = (−b ± √(b² − 4ac)) / 2a; название «Mitternachtsformel», шуточное: «выучи так, чтобы знать в полночь». Используется наряду с pq-Formel. | учебники/распространённая практика: немецкие учебники; Википедия «Mitternachtsformel» | low |
| Выделение полного квадрата | uk;cambridge;ib;us;ru | de;il;lv;es | x² + bx + c = (x + b/2)² − b²/4 + c; решают как (x + k)² = m. В GCSE (higher) и IB обязательно; в РФ изучают как приём (ЕГЭ, для параболы). | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |
| Разложение на множители | uk;cambridge;ib;us | ru;lv;il;de;es | Подбирают пары множителей c, дающие сумму b; для a ≠ 1, «split the middle term»/группировка. Затем каждый множитель = 0. В GCSE основной для «нестрашных» чисел. | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |
| Теорема Виета (подбор корней) | ru;lv;il | de;uk;ib | x₁ + x₂ = −b/a, x₁x₂ = c/a. В РФ основной «быстрый» способ при целых корнях (ФРП 8 кл.). В Германии известен как Satz von Vieta, в UK/US, «sum and product of roots» (A-level). | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Решение по графику / GDC | ib | cambridge | IB AI/AA Paper 2: решения по графику или solver разрешены и ожидаются; запись «from GDC». Cambridge IGCSE (0580): калькулятор разрешён. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |

## 9. Прямая: k и уравнение

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| y = kx + b (угловой коэффициент k) | ru;lv;il;es;de | - | k = угловой коэффициент, b, отрезок на оси y. k по двум точкам: k = (y₂ − y₁)/(x₂ − x₁), b = y₁ − k·x₁. В РФ: подстановка двух точек в систему kx₁ + b = y₁, kx₂ + b = y₂. | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| y = mx + c (gradient m, intercept c) | uk;cambridge;ib | us | Те же обозначения: m = gradient, c = y-intercept. В IB в A&A: y = mx + c, точка–наклон тоже допустима. | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | high |
| Точка–наклон: y − y₁ = m(x − x₁) | us;ib | uk;cambridge | Подставляют любую точку и наклон: y − y₁ = m(x − x₁); затем при необходимости раскрывают скобки. В CCSS HSF.IF/HSG.GPE; в IB, точка и gradient в Section 2. | учебники/распространённая практика: US Algebra 1 textbooks; IB guide | medium |
| y = mx + b (US) | us | - | В США пишут b вместо c (slope-intercept form). | https://www.thecorestandards.org/Math/Content/4/NBT/ | medium |
| Уравнение прямой через две точки (каноническое) | ru;il;lv | - | Используется в аналитической геометрии РФ; в UK/US чаще через gradient + точку. | учебники/распространённая практика: учебники геометрии РФ, Атанасян | low |

## 10. Обозначения

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| Десятичная запятая | ru;lv;il;de;es | - | РФ, Латвия, Германия, Испания (по RAE допускаются обе, но в школе запятая), Израиль: пишут 3,14; тысячи отделяют пробелом (1 000) или точкой в DE/ES (1.000). | учебники/распространённая практика: ГОСТ 8.417 (ru); Duden; RAE | medium |
| Десятичная точка | uk;us;cambridge;ib | il | 3.14; тысячи запятой (1,000). В IB и Cambridge в школьных документах в основном точка; допустимость запятой смотреть в правилах конкретного экзамена. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |
| Знаки деления: «:» (РФ, DE, ES, LV) vs «÷» (UK, US) | ru;lv;de;es | il | РФ/DE/ES: a : b; UK/US/Cambridge: a ÷ b; в алгебре везде дробная черта. IB допускает ÷ и /. | учебники/распространённая практика: учебники по странам | low |
| Интервалы: ]a; b[ и (a; b) | ru;lv | uk;us;ib;cambridge;il;de;es | В РФ: (a; b) с точкой с запятой для открытых; во Франции/Германии и части Европы также ]a; b[. В UK/IB используют неравенства (a < x < b) и интервалы (a, b) на A-level. | учебники/распространённая практика: ФРП, Duden/KMK-учебники, IB guide | low |
| Метод интервалов (знак по промежуткам) | ru | uk;us;ib;de;es | Нули и точки разрыва наносят на ось, определяют знак на каждом промежутке: основной способ неравенств (ФРП 9 кл.). В UK/IB, эскиз графика и чтение по нему. | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| tg, ctg vs tan, cot | ru;lv | uk;us;cambridge;ib | РФ: tg, ctg, arctg; остальные мир: tan, cot, arctan (arc… или tan⁻¹). Не путать tan⁻¹ с 1/tan. | учебники/распространённая практика: ФРП; IB guide | medium |
| lg, ln, log: обозначения | ru;lv;de | uk;us;ib;cambridge | РФ/DE: lg = log₁₀, ln = log_e; UK/IB: log = log₁₀ (log₁₀ x), ln = log_e; US: log часто = log₁₀ или log_e в математике университета. | учебники/распространённая практика: ФРП; IB guide | low |
| Периодическая дробь: (3) / чёрточка / точка над цифрой | ru;lv;il;de;es | uk;us;cambridge;ib | РФ: 0,(3); UK: точка над первой и последней цифрой периода (0.̇ 3̇); US: черта над периодом. | https://www.gov.uk/government/uploads/system/uploads/attachment_data/file/238967/Mathematics_Appendix_1.pdf | low |
| Запись смешанного числа: 2 3/5 vs 2+3/5 | ru;uk;us;il;lv;de;es | - | Целая часть слева без знака: 2 3/5 (не путать с 2·3/5). В РФ ответ на 5–6 классе записывают смешанным числом; в старших, неправильной дробью. | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | low |

## 11. Тригонометрия, производная, экзамены

| Способ | Основной в | Альтернатива в | Описание | Источник | Уверенность |
|---|---|---|---|---|---|
| SOH CAH TOA | uk;cambridge;ib;us | - | Мнемоника sin = Opposite/Hypotenuse, cos = Adjacent/Hypotenuse, tan = Opposite/Adjacent. В РФ вместо неё определения: синус = противолежащий катет / гипотенуза и т.д. | https://www.gov.uk/government/publications/gcse-mathematics-subject-content-and-assessment-objectives | medium |
| Определения через отношение сторон (РФ) | ru;lv;il;de | es | Без мнемоники: sin α = противолежащий / гипотенуза; ctg вводится, tg/ctg, в радианах в 10 классе. | https://edsoo.ru/wp-content/uploads/2025/07/2025_ooo_frp_matematika-5-9_baza.pdf | medium |
| Единичная окружность | ru;ib;uk;cambridge;us;il;lv;de;es | - | Определяют sin, cos как координаты точки на окружности радиуса 1; радианы. В РФ, центральная тема 10 кл., в IB, AA SL, в GCSE, не требуется. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |
| Производная: f′(x), dy/dx, ẏ | ru;uk;ib;cambridge;us;il;lv;de;es | - | РФ и DE: f′(x) (Штрих); UK/IB: dy/dx и f′(x), в IB обязательны оба; в США также Df.  | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | medium |
| Что требуется в записи на экзамене: GDC, show your working, оформление | ib;uk;ru;il | - | IB: ответ с 3 значащими цифрами и пометка GDC при использовании; GCSE: «show your working» (баллы M/A); ЕГЭ: полное обоснованное решение с проверкой (2-я часть); багрут: развёрнутое решение со всеми шагами; Abitur: Rechenweg + Antwortsatz. | https://www.ibo.org/globalassets/new-structure/university-admission/pdfs/dp-mathematics-analysis-and-approaches-guide-en.pdf | low |
