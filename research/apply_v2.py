"""Правки карты ядра v1 -> v2: новые темы из программ Израиля, Германии, Испании, Латвии (16.12.2026).
Запускать один раз от core_map_src_v1.txt."""
import re
from pathlib import Path
lines=Path("core_map_src_v1.txt").read_text().splitlines()
SEP=re.compile(r"(?<=\s)\|(?=\s|$)")
def slug(l):
    if l.startswith('#') or not l.strip(): return None
    return [x.strip() for x in SEP.split(l)][1]
def idx(s):
    for i,l in enumerate(lines):
        if slug(l)==s: return i
    raise KeyError(s)
ins=[
("massa-obem-kg-l","mea | ocenka-velichin | Оценка величин на глаз и по опорным значениям | Estimating measures using benchmarks | | noauto"),
("pryamougolnik-kvadrat","geo | parketty-bordyury | Паркеты и бордюры: узоры из фигур | Tessellations and frieze patterns | figury,zakonomernosti | noauto"),
("kvadratichnaya-funkciya","fun | ekstremum-bez-proizvodnoy | Наибольшее и наименьшее значение через параболу | Maximum and minimum problems with quadratics | |"),
("veroyatnost-chastota-7","dat | simulyaciya-sluchaynyh-opytov | Моделирование случайных опытов | Simulating random experiments | veroyatnost-chastota-7 | noauto"),
("dokazatelstva-algebra","log | neobhodimye-dostatochnye-usloviya | Необходимые и достаточные условия, доказательство от противного | Necessary and sufficient conditions, proof by contradiction | dokazatelstva-algebra | noauto"),
("neobhodimye-dostatochnye-usloviya","log | princip-dirihle-vklyucheniya-isklyucheniya | Принцип Дирихле и формула включений-исключений | The pigeonhole principle and inclusion-exclusion | kombinatorika,mnozhestva | noauto"),
("mnogochleny-delenie","fun | grafiki-mnogochlenov | Многочлены как функции: графики и поведение на краях | Polynomial functions: graphs and end behaviour | uravneniya-vysshih-stepeney | noauto"),
("formula-polnoy-veroyatnosti","dat | nezavisimost-sobytiy | Независимость событий | Independent events | uslovnaya-veroyatnost | noauto"),
("logarifmicheskie-uravneniya","alg | chislo-e-natur-logarifm | Число e и натуральный логарифм | The number e and natural logarithms | pokazatelnaya-funkciya |"),
("vektory-prostranstvo","geo | vektornoe-proizvedenie | Векторное произведение, базис, линейная зависимость | Vector product, basis, linear dependence | |"),
("zakon-bolshih-chisel","dat | aksiomy-veroyatnosti | Аксиомы вероятности | Axioms of probability | nezavisimost-sobytiy | noauto"),
("diagrammy-voronogo","geo | metody-proecirovaniya | Методы проецирования (начертательная геометрия) | Projection methods (descriptive geometry) | vektory-prostranstvo | noauto"),
]
for a,new in ins: lines.insert(idx(a)+1,new)
# метод Гаусса: в 11 классе перед матрицами нет места по ветке, ставим в 11 после svoystv систем
i=idx("aksiomy-veroyatnosti")
lines.insert(i+1,"alg | reshenie-sistem-gauss-rang | Системы линейных уравнений: метод Гаусса, ранг | Linear systems: Gaussian elimination and rank | sistemy-lineynyh | noauto")
lines[0]=lines[0].replace("v0","v2")
Path("core_map_src.txt").write_text("\n".join(lines)+"\n")
print("ok", len(ins)+1)
