globalThis.campusCustomData = {
  "version": 1,
  "updatedAt": "2026-11-28T07:09:13.252Z",
  "author": "team",
  "places": {
    "gymnasium": {
      "aliases": [
        "北航体育馆",
        "球馆"
      ],
      "location": "校园东路东侧",
      "hours": "以场馆预约系统为准",
      "summary": "羽毛球、乒乓球等场地，体育课与线上预约共用；进馆按预约时段。",
      "facilities": [
        {
          "name": "羽毛球厅",
          "note": "主馆/副馆",
          "placeId": "venue-badminton",
          "url": "https://cgyy.buaa.edu.cn/venue/home",
          "auth": "sso"
        },
        {
          "name": "乒乓球厅",
          "note": "主馆",
          "placeId": "venue-pingpong",
          "url": "https://cgyy.buaa.edu.cn/venue/home",
          "auth": "sso"
        }
      ],
      "actions": [
        {
          "label": "去场馆预约",
          "url": "https://cgyy.buaa.edu.cn/venue/home",
          "auth": "sso"
        }
      ],
      "source": "北航场馆预约平台",
      "verifiedAt": "2026-11-26",
      "confidence": "verified",
      "id": "gymnasium"
    },
    "training-lane": {
      "aliases": [
        "跑廊",
        "体能走廊"
      ],
      "summary": "操场边的体能锻炼走廊，同学们俗称「跑廊」。",
      "source": "校园俗称（同学提供）",
      "verifiedAt": "2026-11-26",
      "confidence": "verified",
      "id": "training-lane"
    },
    "delivery-east": {
      "id": "delivery-east",
      "name": "新东门外卖柜",
      "kind": "delivery",
      "x": 1120,
      "y": 596,
      "labelSide": "left",
      "aliases": [
        "东门外卖",
        "新东门取餐"
      ],
      "location": "新东门外侧",
      "hours": "以现场公告为准",
      "summary": "新东门附近取外卖，饭点排队；到柜前准备好取餐码。",
      "source": "新生推送，位置待现场校准",
      "verifiedAt": "2026-11-26",
      "confidence": "estimated",
      "example": true
    },
    "delivery-north": {
      "id": "delivery-north",
      "name": "北门外卖柜",
      "kind": "delivery",
      "x": 655,
      "y": 38,
      "aliases": [
        "北门外卖",
        "北门取餐"
      ],
      "location": "北门外侧",
      "hours": "以现场公告为准",
      "summary": "北门附近取外卖；晚高峰柜口紧张。",
      "source": "新生推送，位置待现场校准",
      "verifiedAt": "2026-11-26",
      "confidence": "estimated",
      "example": true
    },
    "express-south": {
      "id": "express-south",
      "name": "南区快递服务中心",
      "kind": "express",
      "x": 950,
      "y": 885,
      "aliases": [
        "南区快递",
        "南快递",
        "菜鸟驿站"
      ],
      "location": "新主楼南侧",
      "hours": "以现场公告为准",
      "summary": "取寄快递；开学季排队，带好取件码和手机号。",
      "source": "新生推送，位置待现场校准",
      "verifiedAt": "2026-11-26",
      "confidence": "estimated",
      "example": true
    },
    "express-north": {
      "id": "express-north",
      "name": "北区快递服务中心",
      "kind": "express",
      "x": 560,
      "y": 78,
      "aliases": [
        "北区快递",
        "北快递"
      ],
      "location": "新北门西侧（待核）",
      "hours": "以现场公告为准",
      "summary": "北区取寄快递；大件可借小推车。",
      "source": "新生推送，位置待现场校准",
      "verifiedAt": "2026-11-26",
      "confidence": "estimated",
      "example": true
    },
    "venue-badminton": {
      "id": "venue-badminton",
      "name": "羽毛球厅",
      "kind": "venue",
      "parent": "gymnasium",
      "aliases": [
        "羽毛球馆",
        "羽毛球场地"
      ],
      "location": "体育馆主馆/副馆",
      "hours": "以预约系统为准",
      "summary": "体育课与线上预约共用场地，按预约时段入场。",
      "actions": [
        {
          "label": "去预约",
          "url": "https://cgyy.buaa.edu.cn/venue/home",
          "auth": "sso"
        }
      ],
      "source": "北航场馆预约平台",
      "verifiedAt": "2026-11-26",
      "confidence": "verified"
    },
    "venue-pingpong": {
      "id": "venue-pingpong",
      "name": "乒乓球厅",
      "kind": "venue",
      "parent": "gymnasium",
      "aliases": [
        "乒乓球场",
        "乒乓球室"
      ],
      "location": "体育馆主馆",
      "hours": "以预约系统为准",
      "summary": "体育馆主馆乒乓球场，体育课与预约共用。",
      "actions": [
        {
          "label": "去预约",
          "url": "https://cgyy.buaa.edu.cn/venue/home",
          "auth": "sso"
        }
      ],
      "source": "北航场馆预约平台",
      "verifiedAt": "2026-11-26",
      "confidence": "verified"
    },
    "amap-new-main-a": {
      "id": "amap-new-main-a",
      "name": "新主楼A座",
      "kind": "amap",
      "x": 1047,
      "y": 631,
      "minZoom": 2,
      "aliases": [
        "A座",
        "新主A"
      ],
      "location": "新主楼东北翼",
      "summary": "新主楼东北侧楼座，学院办公与教学科研区，与H座、B座连通。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-b": {
      "id": "amap-new-main-b",
      "name": "新主楼B座",
      "kind": "amap",
      "x": 1054.6,
      "y": 694.9,
      "minZoom": 2,
      "aliases": [
        "B座",
        "新主B"
      ],
      "location": "新主楼东翼中段",
      "summary": "新主楼东侧中段楼座，邻近东3门，连通A座与C座。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-c": {
      "id": "amap-new-main-c",
      "name": "新主楼C座",
      "kind": "amap",
      "x": 1050.7,
      "y": 760.1,
      "minZoom": 2,
      "labelBelow": true,
      "aliases": [
        "C座",
        "新主C"
      ],
      "location": "新主楼东南翼",
      "summary": "新主楼东南侧楼座，教学与科研办公区，连通B座与D座。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-d": {
      "id": "amap-new-main-d",
      "name": "新主楼D座",
      "kind": "amap",
      "x": 963.9,
      "y": 765.1,
      "minZoom": 2,
      "labelBelow": true,
      "aliases": [
        "D座",
        "新主D"
      ],
      "location": "新主楼南翼中段",
      "summary": "新主楼南侧中段楼座，内含科研实验室与VR室，邻近唯实园。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-e": {
      "id": "amap-new-main-e",
      "name": "新主楼E座",
      "kind": "amap",
      "x": 877.1,
      "y": 764.5,
      "minZoom": 2,
      "labelBelow": true,
      "aliases": [
        "E座",
        "新主E"
      ],
      "location": "新主楼西南翼",
      "summary": "新主楼西南侧楼座，靠近科技园路与为民楼，连通D座与F座。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-f": {
      "id": "amap-new-main-f",
      "name": "新主楼F座",
      "kind": "amap",
      "x": 869.6,
      "y": 699.7,
      "minZoom": 2,
      "aliases": [
        "F座",
        "新主F"
      ],
      "location": "新主楼西翼中段",
      "summary": "新主楼西侧中段楼座，正对体育馆与科技园路，连通E座与G座。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-g": {
      "id": "amap-new-main-g",
      "name": "新主楼G座",
      "kind": "amap",
      "x": 873.8,
      "y": 635.6,
      "minZoom": 2,
      "aliases": [
        "G座",
        "新主G"
      ],
      "location": "新主楼西北翼",
      "summary": "新主楼西北侧楼座，邻近校园南路与体育馆，连通F座与H座。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-new-main-h": {
      "id": "amap-new-main-h",
      "name": "新主楼H座",
      "kind": "amap",
      "x": 960.2,
      "y": 629.6,
      "minZoom": 2,
      "aliases": [
        "H座",
        "新主H"
      ],
      "location": "新主楼北翼中段",
      "summary": "新主楼北侧中段楼座，面向校园南路与晨兴音乐厅，连通G座与A座。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-student-center": {
      "id": "amap-student-center",
      "name": "大学生活动中心",
      "kind": "amap",
      "x": 398,
      "y": 92,
      "minZoom": 2,
      "aliases": [
        "学生活动中心",
        "大活"
      ],
      "location": "北区食堂北侧",
      "summary": "学生活动与社团排练场所，位于北2门东侧、北区食堂以北。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-intl-college": {
      "id": "amap-intl-college",
      "name": "国际学院",
      "kind": "amap",
      "x": 711.9,
      "y": 317.2,
      "minZoom": 2.5,
      "location": "图书馆院内北侧",
      "summary": "留学生教学与国际交流管理办公楼，位于图书馆北侧、档案馆南侧。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-sino-french": {
      "id": "amap-sino-french",
      "name": "中法工程师学院",
      "kind": "amap",
      "x": 848,
      "y": 412,
      "minZoom": 2,
      "labelBelow": true,
      "aliases": [
        "中法学院"
      ],
      "location": "二号楼区域",
      "summary": "北航中法工程师学院教学办公区，位于主南以南、校园中路南侧。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-security-hall": {
      "id": "amap-security-hall",
      "name": "保卫处综合服务大厅",
      "kind": "amap",
      "x": 634,
      "y": 406,
      "minZoom": 2,
      "labelBelow": true,
      "aliases": [
        "保卫处",
        "安全保卫处"
      ],
      "location": "学生8公寓东侧",
      "summary": "办理校园安全、户籍及车辆出入证等保卫处综合业务。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-logistics": {
      "id": "amap-logistics",
      "name": "后勤保障处",
      "kind": "amap",
      "x": 191.4,
      "y": 582,
      "minZoom": 2.5,
      "location": "校园南路北侧",
      "summary": "校园后勤保障办公点，位于309住宅西侧、北航幼儿园南侧。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-veteran-service": {
      "id": "amap-veteran-service",
      "name": "北航社区退役军人服务站",
      "kind": "amap",
      "x": 238.8,
      "y": 453.4,
      "minZoom": 3,
      "location": "305与307住宅之间",
      "summary": "北航西区社区退役军人事务与便民咨询服务站。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-alumni": {
      "id": "amap-alumni",
      "name": "校友会",
      "kind": "amap",
      "x": 748,
      "y": 512,
      "minZoom": 2.5,
      "labelBelow": true,
      "location": "办公楼南侧",
      "summary": "北航校友总会联络办公点，位于六号楼以南、八号楼以北。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-hall-7": {
      "id": "amap-hall-7",
      "name": "第六馆",
      "kind": "amap",
      "parent": null,
      "aliases": [
        "7馆"
      ],
      "location": "航空航天博物馆东侧",
      "hours": "",
      "summary": "教学科研实验馆，位于晨兴音乐厅东侧、第八馆南侧。",
      "image": "",
      "x": 1026.6,
      "y": 524.5,
      "minZoom": 2.5,
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": false,
      "vertical": false
    },
    "amap-hall-8": {
      "id": "amap-hall-8",
      "name": "第七，八馆",
      "kind": "amap",
      "parent": null,
      "aliases": [
        "8馆"
      ],
      "location": "一号楼东南侧",
      "hours": "",
      "summary": "教学科研实验馆，位于一号楼南侧、第七馆北侧。",
      "image": "",
      "x": 1024.9,
      "y": 463.7,
      "minZoom": 2.5,
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": false,
      "vertical": false
    },
    "amap-hall-9": {
      "id": "amap-hall-9",
      "name": "第九馆",
      "kind": "amap",
      "x": 814.5,
      "y": 531.3,
      "minZoom": 2.5,
      "aliases": [
        "9馆"
      ],
      "location": "航空航天博物馆西侧",
      "summary": "位于八号楼东侧、航空航天博物馆西侧的校内教学科研馆。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-pingpong-hall": {
      "id": "amap-pingpong-hall",
      "name": "乒乓球馆",
      "kind": "amap",
      "x": 766.8,
      "y": 700.4,
      "minZoom": 2.5,
      "labelBelow": true,
      "location": "体育馆南侧",
      "summary": "紧邻体育馆主馆南侧的乒乓球运动场馆，可通过场馆预约平台预约。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-microwave-lab": {
      "id": "amap-microwave-lab",
      "name": "微波工程实验室",
      "kind": "amap",
      "x": 771.2,
      "y": 764.3,
      "minZoom": 3,
      "location": "第十馆南侧",
      "summary": "位于第十馆（IRC楼）南侧的专业科研实验室。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-qiushi-square": {
      "id": "amap-qiushi-square",
      "name": "求是广场",
      "kind": "amap",
      "x": 723,
      "y": 428.4,
      "minZoom": 2,
      "location": "六号楼（办公楼）北侧",
      "summary": "办公楼北侧中心绿地广场，校园散步与活动集合地标。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-qian-statue": {
      "id": "amap-qian-statue",
      "name": "钱学森雕塑",
      "kind": "amap",
      "x": 712.3,
      "y": 374.8,
      "minZoom": 2.5,
      "location": "图书馆南侧",
      "summary": "位于图书馆南广场、校园中路北侧的钱学森先生纪念雕塑。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-main-square": {
      "id": "amap-main-square",
      "name": "主楼广场",
      "kind": "amap",
      "x": 1014.2,
      "y": 290.6,
      "minZoom": 2,
      "location": "主楼东侧、东门内",
      "summary": "主楼正东侧对称礼仪广场，串联星空之路与东西两侧纪念园林。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-beijing-1": {
      "id": "amap-beijing-1",
      "name": "北京一号",
      "kind": "amap",
      "x": 994.3,
      "y": 331.2,
      "minZoom": 2.5,
      "location": "主楼广场南侧",
      "summary": "主楼广场南侧绿地中的空天文化纪念雕塑与打卡地标。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-beijing-2": {
      "id": "amap-beijing-2",
      "name": "北京二号",
      "kind": "amap",
      "x": 992.1,
      "y": 255,
      "minZoom": 2.5,
      "location": "主楼广场北侧",
      "summary": "主楼广场北侧绿地中的空天文化纪念景观地标。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-jingyuan": {
      "id": "amap-jingyuan",
      "name": "静园",
      "kind": "amap",
      "x": 1039.1,
      "y": 289.8,
      "minZoom": 3,
      "location": "主楼广场东侧",
      "summary": "东门内主楼广场东侧的安静绿地小园。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-honghe-stone": {
      "id": "amap-honghe-stone",
      "name": "红河石",
      "kind": "amap",
      "x": 1045.8,
      "y": 253.4,
      "minZoom": 3,
      "location": "主楼广场东北角",
      "summary": "主楼广场东北侧绿地中的校园纪念景观石。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-wang-statue": {
      "id": "amap-wang-statue",
      "name": "王得荣雕塑",
      "kind": "amap",
      "x": 1016.2,
      "y": 362.2,
      "minZoom": 3,
      "location": "主楼广场南端",
      "summary": "位于主楼广场南端、校园中路北侧的校园人物雕塑。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-yuegang-pavilion": {
      "id": "amap-yuegang-pavilion",
      "name": "粤港亭",
      "kind": "amap",
      "x": 797.1,
      "y": 251.6,
      "minZoom": 3,
      "location": "晨读园北侧",
      "summary": "晨读园北端凉亭，主北与图书馆之间的小憩读书处。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-zhihui-yuanquan": {
      "id": "amap-zhihui-yuanquan",
      "name": "智慧·源泉",
      "kind": "amap",
      "x": 765.6,
      "y": 608.5,
      "minZoom": 3,
      "location": "体育馆北侧",
      "summary": "校园南路南侧、体育馆正北面的校园景观雕塑。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-south-garden": {
      "id": "amap-south-garden",
      "name": "南花园",
      "kind": "amap",
      "x": 370.1,
      "y": 708.8,
      "minZoom": 2,
      "location": "校医院东侧、田径场西侧",
      "summary": "校医院与田径场之间的星形步道花园，适合散步休息。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-hangwei-dining": {
      "id": "amap-hangwei-dining",
      "name": "航味餐厅",
      "kind": "amap",
      "x": 628,
      "y": 540,
      "minZoom": 2,
      "labelBelow": true,
      "aliases": [
        "航味"
      ],
      "location": "东区食堂区域",
      "summary": "东区食堂内的风味餐厅，位于学生5公寓北侧、校园东路西侧。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-chaoshifa": {
      "id": "amap-chaoshifa",
      "name": "超市发",
      "kind": "amap",
      "x": 316,
      "y": 515,
      "minZoom": 2,
      "aliases": [
        "校内超市",
        "西区超市"
      ],
      "location": "合一楼西侧、308住宅东侧",
      "summary": "校内生活超市，售卖日用品、零食饮料与学习文具。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-apollo-optical": {
      "id": "amap-apollo-optical",
      "name": "阿波罗眼镜",
      "kind": "amap",
      "x": 316,
      "y": 552,
      "minZoom": 3,
      "location": "超市发南侧",
      "summary": "位于超市发南侧的校内配镜与眼镜维修服务点。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-cotti-dorm15": {
      "id": "amap-cotti-dorm15",
      "name": "库迪咖啡（15公寓店）",
      "kind": "amap",
      "x": 545.6,
      "y": 143,
      "minZoom": 2.5,
      "aliases": [
        "库迪咖啡",
        "北区库迪"
      ],
      "location": "学生15公寓东侧",
      "summary": "北区宿舍区内的咖啡饮品店，靠近15公寓与16公寓。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-cotti-museum": {
      "id": "amap-cotti-museum",
      "name": "库迪咖啡（求是广场店）",
      "kind": "amap",
      "x": 809.9,
      "y": 463.3,
      "minZoom": 2.5,
      "aliases": [
        "库迪咖啡"
      ],
      "location": "求是广场东侧",
      "summary": "位于求是广场与航空航天博物馆之间的校内咖啡店。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-bike-repair": {
      "id": "amap-bike-repair",
      "name": "修理电动车自行车",
      "kind": "amap",
      "x": 314,
      "y": 396,
      "minZoom": 2.5,
      "aliases": [
        "修车点",
        "修自行车"
      ],
      "location": "绿园西南角、201住宅东南侧",
      "summary": "校内自行车与电动车维修、打气及补胎服务点。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-maintenance-station": {
      "id": "amap-maintenance-station",
      "name": "北航维修站",
      "kind": "amap",
      "x": 190.2,
      "y": 229.6,
      "minZoom": 3,
      "location": "101住宅北侧、校园北路旁",
      "summary": "西区住宅与校园设施维修服务点，位于校园北路北侧。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "amap-rainbow-soccer": {
      "id": "amap-rainbow-soccer",
      "name": "小彩虹足球俱乐部",
      "kind": "amap",
      "x": 616.3,
      "y": 926.7,
      "minZoom": 3,
      "location": "南区小操场西侧",
      "summary": "位于校园南部小足球场附近的足球活动场地与俱乐部点位。",
      "source": "高德地图开放平台",
      "verifiedAt": "2026-11-28",
      "confidence": "verified"
    },
    "north-cafe": {
      "labelBelow": true,
      "id": "north-cafe"
    },
    "custom-mx00wqqo-3ecc": {
      "id": "custom-mx00wqqo-3ecc",
      "name": "物美超市",
      "kind": "dining",
      "parent": null,
      "aliases": [
        "物美",
        "超市"
      ],
      "location": "合一楼南侧一层",
      "hours": "00:00 - 23: 59",
      "summary": "物美超市，可以购买日用品",
      "image": "",
      "x": 389.3,
      "y": 517.8,
      "minZoom": 3,
      "source": "现场核对",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": false,
      "vertical": false
    },
    "custom-mx00xltw-4i4z": {
      "id": "custom-mx00xltw-4i4z",
      "name": "茶百道",
      "kind": "dining",
      "parent": null,
      "aliases": [
        "奶茶店"
      ],
      "location": "合一楼一层南侧",
      "hours": "",
      "summary": "",
      "image": "",
      "x": 390,
      "y": 523.8,
      "minZoom": 3,
      "source": "现场核对",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": true,
      "vertical": false
    },
    "east-cafe": {
      "aliases": [
        "学二食堂",
        "二食堂",
        "教工食堂",
        "航味餐厅"
      ],
      "summary": "一层为学二食堂，提供早饭\n二层为教工食堂\n三层为航味餐厅",
      "confidence": "verified",
      "id": "east-cafe"
    },
    "heyi": {
      "aliases": [
        "西区食堂",
        "合一食堂",
        "第一食堂",
        "第四食堂",
        "第七食堂"
      ],
      "summary": "一层有校园卡业务自助办理\n二层为第一食堂\n三层为第四食堂\n四层为清真，第七食堂",
      "id": "heyi"
    },
    "custom-mx01bvfm-19q4": {
      "id": "custom-mx01bvfm-19q4",
      "name": "航味星语",
      "kind": "dining",
      "parent": null,
      "aliases": [
        "面包店"
      ],
      "location": "",
      "hours": "",
      "summary": "",
      "image": "",
      "x": 602.9,
      "y": 528.6,
      "minZoom": null,
      "source": "现场核对",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": true,
      "vertical": false
    },
    "custom-mx01fuhp-38xz": {
      "id": "custom-mx01fuhp-38xz",
      "name": "田径场北门",
      "kind": "gate",
      "parent": null,
      "aliases": [],
      "location": "田径场北侧门",
      "hours": "",
      "summary": "外来人员可刷身份证从此门进入",
      "image": "",
      "x": 430.6,
      "y": 606.3,
      "minZoom": 1,
      "source": "",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": false,
      "vertical": false
    },
    "custom-mx01jl0p-73i1": {
      "id": "custom-mx01jl0p-73i1",
      "name": "南区外卖常用栅栏",
      "kind": "delivery",
      "parent": null,
      "aliases": [
        "拿外卖的地方",
        "外卖"
      ],
      "location": "合一楼北侧",
      "hours": "",
      "summary": "非校园送订单常常将南区外卖送至此处",
      "image": "",
      "x": 410.7,
      "y": 441.3,
      "minZoom": 3,
      "source": "现场核对",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": true,
      "vertical": false
    },
    "custom-mx01mp5d-8i9j": {
      "id": "custom-mx01mp5d-8i9j",
      "name": "南区外卖柜",
      "kind": "delivery",
      "parent": null,
      "aliases": [
        "拿外卖的地方",
        "外卖"
      ],
      "location": "合一楼南侧",
      "hours": "",
      "summary": "非校园送订单常常将南区外卖送至此处\n此处有美团外卖柜",
      "image": "",
      "x": 360.5,
      "y": 558.3,
      "minZoom": 3,
      "source": "现场核对",
      "verifiedAt": "2026-11-28",
      "confidence": "verified",
      "hidden": false,
      "example": false,
      "facilities": [],
      "actions": [],
      "labelSide": "right",
      "labelBelow": false,
      "vertical": false
    }
  }
};
