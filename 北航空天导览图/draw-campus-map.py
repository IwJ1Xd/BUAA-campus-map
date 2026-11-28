"""Draw the campus from the photographed entrance sign in a stable coordinate plane."""

import json
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parent
SOURCE = (ROOT / "campus-data.js").read_text(encoding="utf-8")
MAP = json.loads(SOURCE.partition("=")[2].strip().removesuffix(";"))
WIDTH, HEIGHT = MAP["width"], MAP["height"]
# Campus geometry below follows the pixel positions on the reference photograph.
PHOTO_LEFT, PHOTO_TOP = 164, 54
SCALE = 3

PALETTE = {
    "blank": "#ffffff",
    "campus": "#e2ebf2",
    "plot": "#f2f6f6",
    "plot-edge": "#d5e2e8",
    "road": "#fcfdfe",
    "road-edge": "#c4d3e0",
    "teaching": ("#9ebed8", "#7798b4", "#8daac3"),
    "landmark": ("#789fc9", "#52779e", "#6086af"),
    "housing": ("#d4dee9", "#a9bbce", "#b6c7d6"),
    "student": ("#bbcee3", "#94adca", "#a9bfd7"),
    "research": ("#bccae1", "#93a5c4", "#a9bad5"),
    "sport-roof": ("#95bfcc", "#6e9dab", "#80afbe"),
    "green": "#c1dccd",
    "green-soft": "#d8e9df",
    "green-edge": "#aacbbc",
    "path": "#f5f8ed",
    "water": "#8fbdd5",
    "court": "#95c1ae",
    "track": "#d39d8b",
    "track-edge": "#b88373",
    "blue": "#245684",
    "gold": "#d9aa57",
}
IMAGE_SIZE = (WIDTH * SCALE, HEIGHT * SCALE)
# Inverse fit from the provided AMap TIFF to the photographed sign. Fitted using
# campus road intersections, gates, the stadium, gymnasium and main buildings.
AMAP_TO_PHOTO = (
    1.070515209, -0.0119930927567, -3.69967211816,
    0.0357956591053, 1.09720167499, -51.4687767186,
    1.05424240355e-05, 1.68362256049e-05,
)
image = Image.new("RGB", IMAGE_SIZE, PALETTE["blank"])
draw = ImageDraw.Draw(image, "RGBA")

BOUNDARY = [
    (193, 103), (491, 95), (506, 96), (600, 78), (1056, 78), (1085, 87),
    (1277, 86), (1300, 96), (1308, 255), (1311, 333), (1306, 355),
    (1316, 426), (1314, 510), (1318, 665), (1320, 803), (1318, 920),
    (1318, 1037), (1298, 1060), (1296, 1115), (1284, 1171), (1272, 1195),
    (443, 1200), (425, 1185), (395, 1160), (373, 1140), (350, 1120),
    (329, 1100), (310, 1080), (295, 1060), (284, 1040), (276, 1020),
    (271, 995), (278, 980), (251, 968), (237, 899), (221, 812), (204, 732), (195, 671),
    (199, 620), (198, 547), (200, 455), (194, 436), (192, 364), (192, 283),
    (188, 259),
]


def color(value):
    return PALETTE.get(value, value)


def pixels(points):
    return [(round((x - PHOTO_LEFT) * SCALE), round((y - PHOTO_TOP) * SCALE)) for x, y in points]


def polygon(points, fill, outline=None, width=1):
    draw.polygon(pixels(points), fill=color(fill), outline=color(outline),
                 width=round(width * SCALE))


def line(points, fill, width=1):
    draw.line(pixels(points), fill=color(fill), width=round(width * SCALE), joint="curve")


def walking_path(points, width):
    # Round only landscape paths. Campus roads keep their mapped intersections.
    for _ in range(2):
        softened = [points[0]]
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            softened.extend(((0.75 * x1 + 0.25 * x2, 0.75 * y1 + 0.25 * y2),
                             (0.25 * x1 + 0.75 * x2, 0.25 * y1 + 0.75 * y2)))
        points = [*softened, points[-1]]
    line(points, "#b0cabb", width + 1)
    line(points, "path", width)


def rectangle(x, y, width, height, fill, outline=None):
    polygon([(x, y), (x + width, y), (x + width, y + height), (x, y + height)], fill, outline)


def rounded(x, y, width, height, radius, fill=None, outline=None, weight=1):
    draw.rounded_rectangle(pixels([(x, y), (x + width, y + height)]),
                           radius=round(radius * SCALE), fill=color(fill), outline=color(outline),
                           width=round(weight * SCALE))


def ellipse(x, y, width, height, fill=None, outline=None, weight=1):
    draw.ellipse(pixels([(x, y), (x + width, y + height)]), fill=color(fill),
                 outline=color(outline), width=round(weight * SCALE))


def circle(x, y, radius, fill=None, outline=None, weight=1):
    ellipse(x - radius, y - radius, radius * 2, radius * 2, fill, outline, weight)


def roof(points, style="teaching", depth=4):
    top, wall, edge = PALETTE[style]
    polygon([(x + 5, y + depth + 2) for x, y in points], (44, 76, 110, 15))
    polygon([(x + 3, y + depth + 1) for x, y in points], (40, 68, 99, 25))
    polygon([(x + 2, y + depth) for x, y in points], wall)

    plane = pixels(points)
    left = min(x for x, _ in plane)
    upper = min(y for _, y in plane)
    size = (max(x for x, _ in plane) - left + 1, max(y for _, y in plane) - upper + 1)
    if min(size) >= 8 * SCALE:
        rgb = ImageColor.getrgb(top)
        highlight = tuple(round(value + (255 - value) * 0.24) for value in rgb)
        gradient = ImageOps.colorize(Image.linear_gradient("L").resize(size), highlight, rgb)
        mask = Image.new("L", size)
        ImageDraw.Draw(mask).polygon([(x - left, y - upper) for x, y in plane], fill=255)
        image.paste(gradient, (left, upper), mask)
        draw.polygon(plane, outline=edge, width=SCALE)
    else:
        polygon(points, top, edge)
    line(points[:2], "#edf4fa", 1.05)


def building(x, y, width, height, style="teaching", slope=0, depth=4):
    roof([(x, y), (x + width, y + slope),
          (x + width, y + height + slope), (x, y + height)], style, depth)


def cross_roof(x, y, width, height, style, depth=4):
    inset = min(width, height) / 4
    roof([(x + inset, y), (x + width - inset, y), (x + width - inset, y + inset),
          (x + width, y + inset), (x + width, y + height - inset),
          (x + width - inset, y + height - inset), (x + width - inset, y + height),
          (x + inset, y + height), (x + inset, y + height - inset),
          (x, y + height - inset), (x, y + inset), (x + inset, y + inset)], style, depth)


def tree(x, y, radius=4):
    ellipse(x - radius * 0.45, y - radius * 0.28, radius * 2.07, radius * 1.65, (40, 84, 74, 33))
    circle(x + 0.4, y + 0.6, radius, "#82ae9d")
    circle(x, y, radius, "#9ec6b3", "#8db9a5", 0.45)
    circle(x - radius * 0.23, y - radius * 0.27, radius * 0.65, "#b9d8c8")
    circle(x - radius * 0.40, y - radius * 0.40, radius * 0.32, "#cae1d5")


def road(points, width):
    line(points, "road-edge", width + 1.7)
    line([(x, y + 0.9) for x, y in points], (87, 122, 157, 30), width + 1.4)
    line(points, "road", width)


def draw_campus():
    polygon(BOUNDARY, "campus", "#bccddd", 1.4)
    plots = [
        (201, 105, 288, 157), (204, 281, 290, 158), (208, 459, 287, 207),
        (519, 104, 304, 161), (515, 281, 306, 157), (518, 458, 307, 204),
        (845, 88, 461, 173), (847, 280, 421, 151), (848, 455, 455, 204),
        (217, 682, 282, 288), (518, 682, 308, 199), (851, 682, 159, 207),
        (1043, 691, 242, 193), (628, 894, 201, 284), (851, 897, 166, 291),
        (1034, 901, 270, 279),
    ]
    for x, y, width, height in plots:
        rounded(x, y, width, height, 9, "plot", "plot-edge")
    streets = [
        ([(192, 272), (498, 272), (837, 270), (1254, 271), (1275, 274), (1275, 431)], 10),
        ([(195, 449), (507, 448), (836, 445), (1264, 442), (1275, 431)], 11),
        ([(202, 672), (504, 675), (841, 672), (1313, 669)], 12),
        ([(500, 95), (501, 272), (505, 448), (509, 673), (509, 891)], 11),
        ([(833, 79), (832, 270), (836, 445), (840, 672), (841, 887), (842, 1199)], 12),
        ([(1026, 676), (1027, 815), (1028, 894), (1025, 1197)], 11),
        ([(1275, 354), (1309, 354)], 10),
        ([(1061, 690), (1274, 689), (1281, 696), (1282, 884), (1273, 894),
          (1028, 895), (841, 887), (512, 892)], 9),
        ([(1282, 818), (1318, 818)], 8),
        ([(273, 975), (520, 975), (604, 1027), (614, 1075), (614, 1195)], 9),
        ([(617, 894), (615, 978), (605, 1027)], 8),
        ([(847, 1007), (1025, 1005)], 7),
        ([(1215, 1019), (1218, 1074), (1294, 1074), (1305, 1059)], 7),
        ([(1218, 1074), (1217, 1198)], 6),
        ([(251, 230), (294, 230), (295, 165), (497, 164)], 6),
        ([(255, 229), (252, 178), (263, 143), (289, 121), (394, 120), (394, 99)], 6),
        ([(296, 206), (411, 206), (419, 234), (419, 264)], 5),
        ([(226, 234), (491, 233)], 5),
        ([(415, 278), (422, 442)], 6),
        ([(419, 329), (499, 329)], 4),
        ([(273, 378), (499, 378)], 5),
        ([(412, 420), (501, 419)], 4),
        ([(241, 457), (255, 590), (258, 670)], 6),
        ([(335, 493), (499, 492)], 5),
        ([(430, 493), (429, 526), (501, 527)], 5),
        ([(448, 527), (449, 584), (501, 584)], 5),
        ([(344, 671), (345, 630), (501, 630)], 5),
        ([(400, 679), (402, 938)], 6),
        ([(587, 132), (738, 132), (738, 266)], 5),
        ([(739, 227), (825, 227)], 5),
        ([(594, 498), (749, 498), (749, 450)], 5),
        ([(594, 568), (746, 568), (746, 665)], 5),
        ([(591, 618), (826, 618)], 5),
        ([(593, 497), (593, 617)], 5),
        ([(676, 498), (676, 618)], 5),
        ([(679, 555), (785, 555), (785, 487)], 5),
        ([(748, 488), (827, 488)], 5),
        ([(811, 556), (828, 556)], 5),
        ([(982, 275), (983, 438)], 7),
        ([(1032, 281), (1033, 436)], 7),
        ([(1175, 280), (1176, 435)], 7),
        ([(1177, 357), (1275, 357)], 7),
        ([(973, 449), (973, 494), (985, 494), (985, 631), (985, 670)], 6),
        ([(985, 499), (1252, 499), (1253, 450)], 6),
        ([(1112, 499), (1112, 668)], 6),
        ([(1188, 500), (1188, 668)], 5),
        ([(985, 638), (1188, 638)], 5),
        ([(903, 677), (903, 800), (918, 800), (918, 838), (918, 886)], 6),
        ([(852, 801), (903, 801), (1026, 801)], 6),
        ([(980, 88), (980, 268)], 6),
        ([(1104, 88), (1104, 268)], 6),
        ([(842, 165), (1104, 165)], 5),
        ([(1028, 938), (1215, 938)], 6),
        ([(1028, 1020), (1215, 1020)], 6),
        ([(410, 682), (410, 778), (496, 778), (496, 682)], 5),
        ([(402, 778), (506, 778)], 5),
        ([(254, 676), (268, 968)], 6),
        ([(509, 891), (509, 975)], 8),
        ([(615, 978), (841, 978)], 6),
        ([(841, 1052), (1025, 1052)], 6),
    ]
    for points, width in streets:
        road(points, width)
    circle(677, 554, 12, "road", "road-edge", 1.1)
    circle(1038, 938, 12, "road", "road-edge", 1.1)


def draw_housing():
    # North-west and west-side faculty housing. Courtyards follow the actual blocks.
    roof([(231, 190), (230, 155), (239, 130), (250, 116), (275, 113),
          (393, 111), (394, 132), (277, 135), (263, 144), (257, 171), (256, 190)], "housing", 4)
    for bounds in [
        (405, 104, 32, 51), (453, 101, 37, 49), (516, 96, 79, 15),
        (304, 164, 105, 19), (296, 203, 117, 19), (428, 194, 62, 25),
        (229, 194, 55, 24), (230, 240, 87, 18), (396, 239, 90, 19),
        (314, 288, 92, 16), (431, 289, 57, 19), (314, 334, 95, 16), (430, 337, 60, 18),
        (256, 382, 60, 18), (325, 381, 81, 20), (431, 381, 61, 18),
        (255, 420, 62, 17), (333, 419, 73, 17), (431, 421, 60, 15),
        (332, 466, 63, 19), (414, 464, 72, 21), (443, 509, 47, 16),
        (374, 531, 77, 19), (455, 551, 30, 39), (376, 566, 69, 19), (446, 598, 43, 20),
        (343, 633, 59, 17), (407, 631, 80, 21),
        (258, 693, 61, 14), (325, 693, 67, 14), (272, 728, 117, 14), (277, 764, 112, 14),
        (279, 799, 111, 14), (284, 833, 106, 14), (286, 871, 106, 15), (295, 913, 100, 15),
        (412, 791, 73, 15), (413, 825, 73, 15), (413, 861, 79, 14),
        (520, 696, 42, 11), (521, 733, 43, 11), (522, 827, 43, 11), (523, 865, 43, 13),
    ]:
        building(*bounds, "housing")
    for start_x, start_y, length, count, step, dx in [
        (217, 287, 30, 8, 10, 0), (265, 284, 28, 8, 10, 0),
        (209, 461, 33, 17, 11, 1.3), (254, 461, 35, 13, 12, 0.6),
        (296, 461, 29, 6, 11, 0.4),
    ]:
        for index in range(count):
            building(start_x + index * dx, start_y + index * step, length, 5, "housing", -1, 2)
    # 北航幼儿园：中轴连廊串联北、中、南三翼（右上加宽、左下勾角）
    roof([
        (301, 548), (347, 548), (347, 539), (370, 539), (370, 558),
        (341, 558), (341, 571), (348, 571), (348, 582), (341, 582),
        (341, 591), (370, 591), (370, 602), (338, 602), (338, 608),
        (303, 608), (303, 592), (313, 592), (313, 597), (334, 597),
        (334, 582), (302, 582), (302, 571), (334, 571), (334, 558),
        (301, 558),
    ], "housing", 4)
    # 北航校医院：工字形主楼（南北两翼 + 中央连廊）
    roof([
        (421, 711), (485, 711), (485, 727), (464, 727),
        (464, 752), (485, 752), (485, 768), (421, 768),
        (421, 752), (442, 752), (442, 727), (421, 727),
    ], "housing", 5)

    # North and south student residence blocks + courtyards (matching AMap HD).
    rounded(616, 174, 86, 56, 5, "green-soft", "green-edge")
    rounded(602, 554, 62, 28, 4, "green-soft", "green-edge")
    rounded(708, 554, 64, 28, 4, "green-soft", "green-edge")
    rounded(666, 536, 22, 34, 9, "green-soft", "green-edge")
    roof([(599, 145), (718, 145), (718, 180), (699, 181),
          (699, 165), (622, 165), (622, 181), (599, 181)], "student", 5)
    roof([(600, 224), (618, 224), (618, 238), (697, 238), (697, 223),
          (721, 223), (721, 256), (600, 256)], "student", 5)
    for bounds in [
        (515, 145, 67, 48), (514, 214, 13, 48), (525, 253, 58, 11),
        (748, 153, 54, 24), (749, 191, 68, 24), (746, 239, 72, 22),
        (523, 454, 52, 18), (593, 455, 66, 16), (685, 455, 56, 17), (758, 455, 62, 19),
        (538, 499, 41, 109), (603, 500, 59, 15), (711, 501, 51, 15),
        (603, 538, 59, 14), (714, 538, 61, 14), (604, 588, 63, 16), (709, 587, 60, 16),
        (529, 631, 61, 17), (615, 631, 112, 17), (755, 631, 64, 17), (777, 581, 49, 22),
    ]:
        building(*bounds, "student")

    # Dayuncun residence bars curve around the two sides of the courtyard.
    for points in [
        [(527, 995), (580, 1020), (595, 1034), (586, 1044), (562, 1031), (519, 1010)],
        [(484, 988), (529, 999), (524, 1013), (478, 1002)],
        [(458, 983), (485, 989), (481, 1004), (450, 999)],
        [(384, 990), (435, 986), (438, 1003), (389, 1006)],
        [(337, 1000), (384, 988), (388, 1005), (345, 1017)],
        [(298, 1022), (337, 1001), (345, 1017), (304, 1040)],
        [(333, 1048), (359, 1070), (351, 1084), (324, 1060)],
        [(360, 1069), (393, 1093), (386, 1107), (351, 1083)],
        [(394, 1093), (429, 1113), (422, 1128), (386, 1107)],
        [(428, 1113), (467, 1131), (463, 1147), (421, 1129)],
    ]:
        roof(points, "student")
    for x, y in [(365, 1022), (409, 1011), (466, 1008), (510, 1023)]:
        building(x, y, 13, 20, "student", 2, 3)


def draw_education():
    # North halls, buildings one to nine, and the three wings of the Main Building.
    for bounds in [
        (846, 144, 33, 62), (1074, 179, 47, 31), (1072, 96, 58, 17), (1136, 149, 16, 61),
        (1110, 508, 15, 41), (862, 530, 99, 21), (852, 580, 29, 13),
        (908, 575, 33, 16), (854, 598, 45, 37), (904, 608, 49, 29),
        (848, 288, 28, 26), (898, 296, 59, 23), (912, 322, 22, 12),
        (924, 807, 72, 34), (794, 1095, 25, 30), (913, 904, 100, 23),
        (979, 927, 34, 55), (912, 960, 68, 28), (914, 927, 20, 41),
        (854, 953, 46, 43), (853, 1017, 125, 27), (422, 918, 77, 30),
    ]:
        building(*bounds)
    for x, y, width in [(851, 217, 109), (981, 217, 109), (1116, 217, 114),
                        (985, 450, 113), (1110, 450, 122)]:
        roof([(x, y), (x + 22, y), (x + 22, y + 8), (x + width - 22, y + 8),
              (x + width - 22, y), (x + width, y), (x + width, y + 35),
              (x + width - 22, y + 35), (x + width - 22, y + 28), (x + 22, y + 28),
              (x + 22, y + 35), (x, y + 35)], "teaching", 4)
    for bounds in [(806, 548, 16, 17), (779, 493, 45, 42), (994, 584, 34, 42),
                   (1036, 514, 68, 114), (639, 905, 41, 206),
                   (694, 895, 127, 192), (643, 1092, 144, 30)]:
        building(*bounds, "teaching")
    building(994, 516, 32, 30, "research")
    roof([(857, 916), (868, 916), (868, 903), (898, 903), (898, 939),
          (857, 939)], "research")
    # 航空航天博物馆东侧第七/八馆（与晨兴音乐厅分离，贴合高德实景）
    building(1124, 512, 54, 56, "research", depth=5)
    building(1198, 512, 68, 54, "research", depth=5)
    building(1198, 576, 68, 56, "research", depth=5)
    # 晨兴音乐厅（独立演艺厅轮廓）
    roof([(1122, 582), (1180, 582), (1180, 628), (1130, 628), (1122, 620)], "sport-roof", 6)
    for matches in [
        (904, 122, 54, 32), (1179, 146, 73, 49), (1204, 948, 71, 29),
        (1050, 1076, 155, 69),
    ]:
        building(*matches, "research", depth=7)
    building(528, 285, 69, 30, "sport-roof")

    # 图书馆：连体 U/C 字形主楼（南翼+西翼+东翼）+ 院内北侧国际学院
    roof([
        (855, 346), (874, 346), (874, 389), (941, 389), (941, 346),
        (960, 346), (960, 413), (855, 413),
    ], "landmark", 6)
    building(884, 338, 50, 20, "landmark", depth=5)
    building(888, 364, 42, 16, "teaching", depth=4)

    # Main Building wings open west, opposite the east-facing facade and Starry Road.
    main = [(1040, 291), (1110, 291), (1110, 280), (1133, 280), (1133, 417),
            (1110, 417), (1110, 412), (1040, 412), (1040, 392), (1100, 393),
            (1100, 364), (1040, 364), (1040, 337), (1100, 339), (1100, 310),
            (1040, 311)]
    roof(main, "landmark", 7)
    rectangle(1110, 304, 9, 89, "#a8c7df")
    line([(1124, 285), (1124, 407)], "#91b3d3", 1.25)
    for y in (301, 350, 403):
        line([(1052, y), (1095, y)], "#c3d7e8", 1.1)

    # 新主楼：A–H 座外环连廊 + 中央大绿地庭院 + 中央方厅（对照高德高清底图）
    roof([
        (1048, 699), (1272, 699), (1272, 874), (1048, 874),
    ], "landmark", 8)
    # 挖出中央大型绿色庭院（保留四周 A-H 座宽楼体）
    rounded(1082, 730, 156, 112, 4, "#6088af")
    rounded(1085, 733, 150, 106, 4, "green-soft", "#aacbbc", 1.2)
    # 庭院内对称十字与环道
    line([(1089, 786), (1231, 786)], "path", 1.8)
    line([(1160, 737), (1160, 835)], "path", 1.8)
    rounded(1118, 754, 84, 64, 5, outline="path", weight=1.5)
    for tx, ty in [(1098, 746), (1222, 746), (1098, 824), (1222, 824),
                   (1112, 786), (1208, 786)]:
        tree(tx, ty, 3.2)
    # 中央核心方厅与屋顶采光天窗
    building(1134, 761, 52, 50, "landmark", depth=4)
    rounded(1140, 767, 40, 38, 3, "#96b8d8", "#89acd0")
    for x in [1058, 1094, 1130, 1172, 1208, 1244]:
        rounded(x, 707, 16, 10, 1.5, "#afcbe4")
        rounded(x, 854, 16, 10, 1.5, "#a4c1dd")
    for y in [744, 782, 820]:
        rounded(1056, y, 12, 16, 1.5, "#afcbe4")
        rounded(1252, y, 12, 16, 1.5, "#a4c1dd")


def draw_gardens():
    rounded(516, 285, 311, 154, 11, "green", "green-edge")
    rounded(520, 289, 303, 146, 9, outline="#b4d3c3", weight=1)
    pond = [(710, 356), (728, 329), (752, 313), (775, 320), (786, 346),
            (799, 367), (813, 406), (809, 427), (790, 434), (777, 417),
            (767, 392), (759, 368), (744, 356), (731, 368)]
    polygon(pond, "water", "#e3eeed", 2.4)
    polygon([(753, 321), (768, 327), (780, 352), (790, 375), (803, 413),
             (792, 427), (781, 413), (769, 377), (756, 354), (735, 346)], "#9dc8db")
    line([(752, 329), (768, 341), (779, 369), (791, 389)], "#c2dfeb", 1.6)
    garden_paths = [
        [(525, 372), (558, 359), (581, 335), (620, 323), (675, 342), (705, 379), (736, 401)],
        [(548, 422), (566, 407), (573, 367), (550, 322), (568, 290)],
        [(671, 287), (672, 325), (673, 360), (675, 397), (680, 430)],
        [(591, 431), (633, 406), (660, 383), (704, 379), (726, 357)],
        [(610, 369), (617, 331), (633, 308), (669, 287)],
        [(726, 361), (736, 318), (757, 300), (781, 294), (806, 292)],
        [(555, 424), (590, 426), (624, 413), (670, 404), (705, 424), (762, 424)],
    ]
    for path in garden_paths:
        walking_path(path, 2.5)
    circle(672, 358, 10, "#aad1be", "path", 2)
    circle(672, 358, 3.2, "#8abda7", "#bddbcd", 1)
    for x, y in [
        (525, 349), (547, 384), (574, 412), (589, 410), (606, 383),
        (625, 343), (628, 306), (647, 371), (691, 307), (700, 393),
        (716, 410), (758, 407), (776, 301), (802, 308), (821, 391),
    ]:
        tree(x, y, 4.3)
        if x < 712:
            tree(x + 5.2, y + 3.7, 3.1)

    for x, y, w, h in [(976, 283, 48, 148), (1181, 282, 91, 64), (1183, 371, 89, 62),
                       (863, 459, 109, 66)]:
        rounded(x, y, w, h, 7, "green", "green-edge")
        walking_path([(x + 5, y + h - 8), (x + w / 2, y + h / 2),
                      (x + w - 7, y + 8)], 2)
        walking_path([(x + 7, y + 10), (x + w / 2, y + h / 2),
                      (x + w - 7, y + h - 11)], 1.8)
        for tree_x, tree_y in [(x + 9, y + 8), (x + w - 13, y + h / 5),
                               (x + w / 2, y + h - 9)]:
            tree(tree_x, tree_y, 4)
    # 主楼广场中央对称圆环步道（北京一号 / 北京二号 / 静园）
    circle(1226, 314, 16, outline="path", weight=1.8)
    circle(1227, 402, 16, outline="path", weight=1.8)

    # 唯实园：弧形草坪与弯曲园路（对照高德高清底图）
    polygon([(1046, 956), (1142, 952), (1184, 964), (1188, 1018),
             (1176, 1060), (1046, 1058)], "green", "green-edge")
    walking_path([(1054, 1014), (1096, 992), (1146, 988), (1180, 1004)], 2.2)
    walking_path([(1100, 992), (1126, 1030), (1166, 1048)], 1.8)
    for tx, ty in [(1068, 974), (1134, 968), (1162, 1024), (1084, 1042)]:
        tree(tx, ty, 4.1)

    # 南花园：校医院与田径场之间的星形步道花园
    rounded(520, 746, 44, 72, 6, "green", "green-edge")
    walking_path([(524, 750), (542, 782), (560, 814)], 1.6)
    walking_path([(560, 750), (542, 782), (524, 814)], 1.6)
    walking_path([(542, 748), (542, 816)], 1.5)
    circle(542, 782, 5, "#aad1be", "path", 1.5)
    for tx, ty in [(528, 764), (556, 764), (528, 800), (556, 800)]:
        tree(tx, ty, 3)

    polygon([(346, 1038), (404, 1026), (468, 1021), (512, 1044), (521, 1091),
             (474, 1130), (434, 1121), (383, 1096)], "green-soft", "green-edge")
    walking_path([(370, 1060), (411, 1063), (434, 1090), (476, 1112)], 2.2)
    for x, y in [(373, 1047), (415, 1085), (472, 1104), (488, 1052)]:
        tree(x, y, 4.1)
    line([(1133, 352), (1176, 353), (1267, 353)], "#b7cde0", 2)
    for x in range(1183, 1264, 13):
        circle(x, 353, 2.15, "gold", "#fff6d9")


def court(x, y, width, height):
    rounded(x, y, width, height, 1.6, "court", "#e9f3eb")
    line([(x, y + height / 2), (x + width, y + height / 2)], "path", 0.9)
    circle(x + width / 2, y + height / 2, width / 6, outline="path", weight=0.8)
    if width > 15:
        for side in (y + 2, y + height - 4):
            rectangle(x + width / 3, side, width / 3, 2, "court", "#e3f0e8")


def draw_sports():
    rounded(596, 705, 101, 167, 47, "#c8d3d7")
    rounded(594, 702, 101, 167, 47, "track", "track-edge", 1.6)
    for inset in (3.5, 7, 10.5, 14):
        rounded(594 + inset, 702 + inset, 101 - 2 * inset, 167 - 2 * inset,
                47 - inset, outline="#f9e7df", weight=0.95)
    rounded(612, 721, 65, 126, 29, "court")
    for index in range(8):
        turf = "#a8cebc" if index % 2 == 0 else "#96c3ae"
        rectangle(620, 737 + index * 12, 49, 12, turf)
    polygon([(620, 737), (669, 737), (669, 833), (620, 833)], None, "path")
    line([(620, 785), (669, 785)], "path", 1.45)
    circle(644.5, 785, 8.5, outline="path")
    for y in (737, 820):
        rectangle(632, y, 25, 13, "court", "path")
    building(574, 699, 15, 164, "sport-roof", depth=2)
    rounded(704, 698, 9, 166, 3, "court", "green-edge")
    for y in [700, 728]:
        for x in [720, 740, 760]:
            court(x, y, 17, 22)
    for column in range(4):
        for row in range(5):
            court(770 + column * 13, 719 + row * 29, 12, 25)
    court(721, 757, 44, 39)
    court(721, 802, 44, 45)
    # 体育馆主馆（矩形阶梯大馆）+ 南侧乒乓球馆（贴合高德高清底图）
    roof([
        (916, 706), (998, 706), (998, 774), (986, 774), (986, 792),
        (928, 792), (928, 774), (916, 774),
    ], "sport-roof", 7)
    rounded(934, 718, 46, 46, 4, "#a8cbd5", "#76a2b2")
    for x in range(941, 976, 7):
        line([(x, 723), (x, 759)], "#c1dce3", 0.85)
    building(854, 716, 45, 82, "sport-roof", depth=6)
    building(852, 819, 47, 65, "sport-roof", depth=3)
    for x in [899, 910]:
        court(x, 823, 9, 54)
    rounded(853, 1061, 84, 43, 18, "court", "path", 2)
    rectangle(875, 1068, 40, 29, "court", "path")
    for x in [402, 421, 440, 459, 478]:
        court(x, 886, 15, 28)


def keep_campus_only():
    # Clip every layer, including interior road strokes, to the photographed boundary.
    mask = Image.new("L", IMAGE_SIZE)
    ImageDraw.Draw(mask).polygon(pixels(BOUNDARY), fill=255)
    outside = Image.new("RGB", IMAGE_SIZE, PALETTE["blank"])
    outside.paste(image, mask=mask)
    a, b, c, d, e, f, g, h = AMAP_TO_PHOTO
    across_pixels = (a, b, c * SCALE, d, e, f * SCALE, g / SCALE, h / SCALE)
    return outside.transform(
        IMAGE_SIZE,
        Image.Transform.PERSPECTIVE,
        across_pixels,
        resample=Image.Resampling.BICUBIC,
        fillcolor=PALETTE["blank"],
    )


def label_font(size, bold=False):
    face = "msyhbd.ttc" if bold else "msyh.ttc"
    return ImageFont.truetype(f"C:/Windows/Fonts/{face}", round(size * SCALE))


def overlaps(a, b):
    return a[0] < b[2] and a[2] > b[0] and a[1] < b[3] and a[3] > b[1]


def draw_export_labels():
    fonts = {
        "primary": label_font(14, True),
        "detail": label_font(9.5),
        "road": label_font(11, True),
        "gate": label_font(11, True),
    }
    marker_colors = {"housing": "#3d5576", "garden": "#2f5d4c", "sport": "#7d4939"}
    occupied = []
    for place in sorted(MAP["places"], key=lambda item: (item["kind"] != "road", item["level"] != "primary")):
        if place.get("export") is False or place.get("parent"):
            continue
        x, y = place["x"] + PHOTO_LEFT, place["y"] + PHOTO_TOP
        kind, name, level = place["kind"], place["name"], place["level"]
        ink = marker_colors.get(kind, PALETTE["blue"])
        font = fonts.get(kind) or fonts.get(level) or fonts["detail"]
        if kind == "road":
            if place.get("vertical"):
                half_height = len(name) * 6
                occupied.append((x - 6, y - half_height, x + 6, y + half_height))
                for number, character in enumerate(name):
                    label_y = y + (number - (len(name) - 1) / 2) * 12
                    draw.text(pixels([(x, label_y)])[0], character, font=font, fill="#496781", anchor="mm")
            else:
                half_width = font.getlength(name) / SCALE / 2
                occupied.append((x - half_width, y - 7, x + half_width, y + 7))
                draw.text(pixels([(x, y)])[0], name, font=font, fill="#496781", anchor="mm")
            continue

        half_width = font.getlength(name) / SCALE / 2 + (6 if level == "primary" else 3)
        half_height = 10 if level == "primary" else 7
        offset_y = half_height + 5
        preferred = offset_y if place.get("labelBelow") else -offset_y
        options = [(x, y + preferred), (x, y - preferred),
                   (x - half_width - 5, y), (x + half_width + 5, y),
                   (x - 8, y + 2 * preferred), (x + 8, y - 2 * preferred)]
        for label_x, label_y in options:
            bounds = (label_x - half_width, label_y - half_height,
                      label_x + half_width, label_y + half_height)
            if any(overlaps(bounds, old) for old in occupied):
                continue
            occupied.append(bounds)
            if level == "primary":
                rounded(bounds[0] + 0.5, bounds[1] + 1.2, half_width * 2, half_height * 2, 4, "#c5d5e0")
            rounded(bounds[0], bounds[1], half_width * 2, half_height * 2, 4, "#fcfdff", "#d4e2ec", 0.7)
            draw.text(pixels([(label_x, label_y)])[0], name, font=font, fill=ink, anchor="mm")
            break
        circle(x, y, 3.5 if level == "primary" else 2.05, ink, "#ffffff", 0.75)

    x, y = 1259, 142
    circle(x, y, 17, "#fcfdff", "#adcadf")
    circle(x, y, 14, outline="#d7e6f1")
    draw.text(pixels([(x, y - 7)])[0], "N", font=label_font(9, True), fill=PALETTE["blue"], anchor="mm")
    polygon([(x, y - 1), (x - 5, y + 10), (x, y + 7)], "blue")
    polygon([(x, y - 1), (x + 5, y + 10), (x, y + 7)], "#87afd0")


def save_map():
    global image, draw
    draw_campus()
    draw_gardens()
    draw_housing()
    draw_education()
    draw_sports()
    image = keep_campus_only()
    draw = ImageDraw.Draw(image)
    resolution = (WIDTH * 2, HEIGHT * 2)
    image.resize(resolution, Image.Resampling.LANCZOS).save(ROOT / "campus-base.webp", lossless=True, method=6)
    draw_export_labels()
    image.resize(resolution, Image.Resampling.LANCZOS).save(ROOT / "北航学院路校区-点位标注图.png", optimize=True)


if __name__ == "__main__":
    save_map()
