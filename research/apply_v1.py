"""Правки карты ядра v0 -> v1 по итогам crosswalk (16.12.2026). Запускать один раз от core_map_src_v0.txt."""
import re
from pathlib import Path
src=Path("core_map_src_v0.txt"); out=Path("core_map_src.txt")
lines=src.read_text().splitlines()
SEP=re.compile(r"(?<=\s)\|(?=\s|$)")
def slug(l):
    if l.startswith('#') or not l.strip(): return None
    return [x.strip() for x in SEP.split(l)][1]
def idx(s):
    for i,l in enumerate(lines):
        if slug(l)==s: return i
    raise KeyError(s)
def insert_after(s,new): lines.insert(idx(s)+1,new)
def move_after(s,after):
    l=lines.pop(idx(s)); lines.insert(idx(after)+1,l)
def retitle(s,ru,en):
    i=idx(s); f=[x.strip() for x in SEP.split(lines[i])]; f[2]=ru; f[3]=en; lines[i]=" | ".join(f)
lines=[re.sub(r"\s*only=\S+","",l) if slug(l) else l for l in lines]
move_after("prostranstvennye-figury","figury")
i=idx("prostranstvennye-figury"); lines[i]=lines[i].replace("| figury | noauto","| figury |")
retitle("uslovnaya-veroyatnost","Условная вероятность","Conditional probability")
move_after("uslovnaya-veroyatnost","derevo-veroyatnostey")
move_after("sluchaynye-velichiny","ispytaniya-bernulli")
move_after("matozhidanie-dispersiya","sluchaynye-velichiny")
retitle("predel-nepreryvnost","Предел функции","Limits")
retitle("tela-vrashcheniya","Тела вращения: сечения и площади поверхностей","Solids of revolution: cross-sections and surface area")
retitle("differencialnye-uravneniya","Дифференциальные уравнения первого порядка","First-order differential equations")
retitle("matricy","Матрицы: действия с матрицами","Matrices: operations")
ins=[
("chasy-celyy-chas" ,"log | algoritmy-instrukcii | Алгоритмы: пошаговые инструкции | Algorithms: step-by-step instructions | | noauto"),
("verno-neverno","dat | vozmozhno-nevozmozhno | Возможно, невозможно, обязательно | Certain, possible, impossible | verno-neverno | noauto"),
("vremya-sutki-kalendar","mea | temperatura | Температура и термометр | Temperature and thermometers | |"),
("edinicy-velichin","mea | vremya-24-chasa | 24-часовой формат и часовые пояса | 24-hour clock and time zones | vremya-sutki-kalendar |"),
("logicheskie-zadachi","log | algoritmy-blok-shemy | Алгоритмы и блок-схемы | Algorithms and flowcharts | algoritmy-instrukcii | noauto"),
("dannye-5","dat | veroyatnost-shkala | Вероятность на шкале от 0 до 1 | The probability scale from 0 to 1 | vozmozhno-nevozmozhno,obyknovennye-drobi | noauto"),
("cilindr-konus-shar","geo | vidy-spereti-sboku-sverhu | Виды тела спереди, сбоку, сверху | Plans and elevations | prostranstvennye-figury |"),
("lineynye-uravneniya","alg | vyrazit-peremennuyu | Выражаем переменную из формулы | Rearranging formulae | bukvennye-vyrazheniya |"),
("fsu","alg | fsu-kuby | Куб суммы и разности, сумма и разность кубов | Cubes of binomials, sum and difference of cubes | |"),
("zadachi-uravneniem","wrd | sostavnye-velichiny | Составные величины: плотность, цена за единицу, производительность | Compound measures: density, unit price, rates | otnosheniya,skorost-vremya-rasstoyanie | noauto"),
("summa-uglov-treugolnika","geo | neravenstvo-treugolnika | Неравенство треугольника, перпендикуляр и наклонная | Triangle inequality | |"),
("chastota-veroyatnost","dat | veroyatnost-chastota-7 | Теоретическая и экспериментальная вероятность | Theoretical and experimental probability | veroyatnost-shkala |"),
("nepolnye-kvadratnye","alg | vydelenie-polnogo-kvadrata | Выделение полного квадрата | Completing the square | fsu |"),
("sistemy-neravenstv","alg | neravenstva-dvuh-peremennyh | Неравенства с двумя переменными на плоскости | Inequalities in two variables: regions | lineynaya-funkciya |"),
("ploshchadi-mnogougolnikov","geo | obemy-kruglyh-tel | Объёмы цилиндра, конуса и шара | Volumes of cylinders, cones and spheres | cilindr-konus-shar,parallelepiped-obem |"),
("vpisannaya-opisannaya","geo | zamechatelnye-tochki-treugolnika | Замечательные точки треугольника | Triangle centres: medians, altitudes, bisectors | |"),
("zamechatelnye-tochki-treugolnika","geo | vzaimnoe-raspolozhenie-okruzhnostey | Взаимное расположение двух окружностей | Relative position of two circles | okruzhnost-kasatelnaya |"),
("mnozhestva","dat | dvusstoronnie-tablicy | Двусторонние таблицы частот | Two-way frequency tables | |"),
("dvusstoronnie-tablicy","dat | kvartili-stvol-list | Квартили, межквартильный размах, диаграмма «ствол-листья» | Quartiles, IQR and stem-and-leaf diagrams | mediana-moda-razmah |"),
("derevo-veroyatnostey","dat | pravilo-umnozheniya | Правило умножения в комбинаторике | The product rule for counting | |"),
("raspoznavanie-grafikov","fun | kusochnye-funkcii | Кусочные функции | Piecewise functions | |"),
("neravenstva-dvuh-peremennyh","alg | lineynoe-programmirovanie | Линейное программирование | Linear programming | |"),
("vpisannye-ugly","geo | teoremy-hord-sekushchih | Теоремы о хордах, секущих и касательной | Intersecting chords and secants | |"),
("granicy-pogreshnosti","num | sistemy-schisleniya | Системы счисления с разными основаниями | Number bases | mnogoznachnye-chisla | noauto"),
("podobie-ploshchadi-obemy","geo | fraktaly | Фракталы и самоподобие | Fractals and self-similarity | podobie-treugolnikov | noauto"),
("geometricheskaya-progressiya","alg | beskonechnaya-gp | Сумма бесконечно убывающей геометрической прогрессии | Sum to infinity of a geometric series | |"),
("svoystva-funkciy","fun | racionalnye-funkcii | Дробно-рациональные функции и асимптоты | Rational functions and asymptotes | obratnaya-proporcionalnost |"),
("formuly-slozheniya","alg | obratnye-trigonometricheskie | Арксинус, арккосинус, арктангенс; sec, cosec, cot | Inverse trig functions; sec, cosec, cot | |"),
("secheniya","geo | simmetriya-v-prostranstve | Симметрия в пространстве | Symmetry in space | simmetriya-centralnaya |"),
("binomialnoe-raspredelenie","dat | formula-polnoy-veroyatnosti | Формула полной вероятности | The law of total probability | uslovnaya-veroyatnost | noauto"),
("formula-polnoy-veroyatnosti","dat | planirovanie-issledovaniy | Планирование исследования: выборка, эксперимент, наблюдение | Designing studies: samples, experiments, observational studies | sbor-dannyh-vyborki | noauto"),
("teoriya-chisel","alg | summirovanie-ryadov | Суммирование рядов, метод разностей | Summing series, method of differences | arifmeticheskaya-progressiya | noauto"),
("predel-nepreryvnost","cal | nepreryvnost-asimptoty | Непрерывность, разрывы, асимптоты | Continuity, discontinuities, asymptotes | racionalnye-funkcii |"),
("regressiya","dat | zakon-bolshih-chisel | Закон больших чисел | The law of large numbers | |"),
("zakon-bolshih-chisel","fun | matematicheskoe-modelirovanie | Моделирование функциями | Modelling with functions | regressiya |"),
("metody-integrirovaniya","cal | nesobstvennye-integraly | Несобственные интегралы | Improper integrals | |"),
("nesobstvennye-integraly","cal | teoremy-o-srednem | Теоремы Ролля и Лагранжа | Rolle's and mean value theorems | issledovanie-funkcii | noauto"),
("teoremy-o-srednem","cal | pravilo-lopitalya | Правило Лопиталя | L'Hôpital's rule | nepreryvnost-asimptoty | noauto"),
("neyavnoe-differencirovanie","cal | parametricheskie-krivye | Параметрически заданные кривые | Parametric curves | |"),
("differencialnye-uravneniya","cal | du-vtorogo-poryadka | Дифференциальные уравнения второго порядка | Second-order differential equations | kompleksnye-chisla |"),
("ryady-makloren","cal | giperbolicheskie-funkcii | Гиперболические функции | Hyperbolic functions | pokazatelnaya-funkciya | noauto"),
("kompleksnye-trigonometricheskaya","num | kompleksnye-korni | Корни n-й степени из комплексного числа | nth roots of complex numbers | |"),
("matricy","alg | matricy-opredeliteli | Определители, обратная матрица, преобразования | Determinants, inverses and transformations | |"),
("matricy-opredeliteli","alg | sobstvennye-znacheniya | Собственные значения и векторы | Eigenvalues and eigenvectors | |"),
("sobstvennye-znacheniya","alg | vektornye-prostranstva | Векторные пространства | Vector spaces | vektory-prostranstvo |"),
("teoriya-grafov","dat | diskretnaya-optimizaciya | Дискретная оптимизация: потоки в сетях, теория игр | Decision maths: network flows, game theory | lineynoe-programmirovanie |"),
("formula-bayesa","dat | cepi-markova | Цепи Маркова | Markov chains | matricy |"),
("puassonovo-raspredelenie","dat | proizvodyashchie-funkcii | Производящие функции вероятностей | Probability generating functions | |"),
("proverka-gipotez","dat | doveritelnye-intervaly | Доверительные интервалы, центральная предельная теорема | Confidence intervals and the central limit theorem | |"),
("momenty","mec | rabota-energiya | Работа, энергия, мощность | Work, energy and power | sily-nyuton |"),
("rabota-energiya","mec | impuls-soudareniya | Импульс и соударения | Momentum and collisions | |"),
("impuls-soudareniya","mec | dvizhenie-po-okruzhnosti | Движение по окружности | Circular motion | radiannaya-mera |"),
("dvizhenie-po-okruzhnosti","mec | zakon-guka | Закон Гука и упругая энергия | Hooke's law and elastic energy | |"),
("zakon-guka","mec | centr-mass | Центр масс | Centres of mass | momenty |"),
]
for after,new in ins: insert_after(after,new)
out.write_text("\n".join(lines)+"\n")
