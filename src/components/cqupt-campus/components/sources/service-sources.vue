<script setup lang="ts">
import { venueKind } from '../../data/venues'
import { campusShops } from '../../data/landmarks'
import { lookup } from '../../data/page-lookups'
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
  scene: { state, active },
} = useCampusPage()
</script>

<template>
  <p
    v-if="
      state.services?.length ||
      active?.use === 'canteen' ||
      lookup(campusShops, active?.name)
    ">
    <template v-if="state.services?.length">{{
      words(
        '学校入学指南列有直饮水设备，学生公寓另配自助洗衣机和烘干机。模型在首层示意其摆放位置和数量。',
        'The student guide lists drinking-water dispensers and self-service washers and dryers in student housing. Their number and ground-floor placement are illustrative.',
      )
    }}</template>
    <template v-if="active?.name === '莘莘美食城'"
      >{{
        words(
          '入学指南记载新世纪超市位于兴业苑食堂一楼。店面位置、面积和货架排列为示意，营业时段按模型中的楼宇作息模拟。',
          'The student guide places New Century Supermarket on the ground floor of Xingye Dining Hall. Its footprint, position and shelving are illustrative. Opening hours follow the simulated building schedule.',
        )
      }}
      <a
        href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202509/t20250904_14968259.html"
        >{{
          words('兴业苑食堂三楼餐饮许可', 'Third-floor food service licence')
        }}</a
      >
      ·
    </template>
    <template v-else-if="active?.name === '滨湖餐厅'">
      {{
        words(
          '滨湖餐厅启用时，校方介绍这里兼供就餐、休闲和学习。剖面把便利店放在一楼，二楼设卡座，三楼设学习长桌。楼层安排和陈设为示意。',
          'When Binhu Dining Hall opened, the university described it as a place to eat, relax and study. The cutaway places the shop on the ground floor, booth seating on the second and study counters on the third. The floor assignments and furnishings are illustrative.',
        )
      }}
      <a href="https://cbgc.scol.com.cn/news/5435030">{{
        words('餐厅启用报道', 'Dining hall opening report')
      }}</a>
      ·
    </template>
    <template v-else-if="active?.name === '大学城食堂'">{{
      words(
        '指南把晶星超市列在二、三楼之间。模型将店面接在楼梯的半层平台，店铺尺寸和陈设为示意。',
        'The guide places Jingxing Market between the second and third floors. The model connects it to the stair landing. Its dimensions and fittings are illustrative.',
      )
    }}</template>
    <template v-else-if="active?.name === '明理苑8舍'">{{
      words(
        '指南把学惠GO超市列在一楼。店面在模型中朝向入口大厅，具体位置、尺寸和陈设为示意。',
        'The guide places Xuehui GO Market on the ground floor. The model faces the shop toward the lobby. Its position, dimensions and fittings are illustrative.',
      )
    }}</template>
    <a href="https://app.gaokaozhitongche.com/newsguide/h/rgxn5p6N">{{
      words(
        '2026 新生入学指南 · 校园生活服务',
        'Campus services in the 2026 student guide',
      )
    }}</a>
  </p>
  <p v-if="active?.groundDiningUnit === 'burger-counter'">
    {{
      words(
        '2026 年 9 月公示的餐饮许可将汉堡王列在大学城食堂一楼一号商铺。点餐和取餐柜台、备餐台及通道的位置和尺寸为示意。',
        'A food service licence published in September 2026 lists Burger King in Unit 1 on the ground floor. The positions and dimensions of the order counter, pickup counter, prep bench and aisles are illustrative.',
      )
    }}
    <a
      href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202609/t20260903_16024320.html"
      >{{ words('一号商铺餐饮许可', 'Unit 1 food service licence') }}</a
    >
  </p>
  <p v-if="active?.name === '莘莘美食城'">
    {{
      words(
        '餐饮许可将快乐食间列在兴业苑，所在楼层待核实。',
        'The food service licence places Kuaile Shijian in Xingye. Its floor has yet to be confirmed.',
      )
    }}
    <a
      href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202508/t20250807_14884677.html"
      >{{ words('快乐食间餐饮许可', 'Kuaile Shijian food service licence') }}</a
    >
  </p>
  <p v-if="active?.name === '中心食堂'">
    {{
      words(
        '瑞幸咖啡的餐饮许可地址为中心食堂 17 号档口，所在楼层待核实。',
        'The food service licence lists Luckin Coffee at stall 17 in Central Dining Hall. Its floor has yet to be confirmed.',
      )
    }}
    <a
      href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202509/t20250928_15049743.html"
      >{{ words('17 号档口餐饮许可', 'Stall 17 food service licence') }}</a
    >
    {{
      words(
        '2021 年，中心食堂二楼曾举办厨艺劳动技能示范。模型据此搭设示范灶和备料桌。',
        'In 2021 the second floor hosted a cooking skills demonstration. The model recreates the activity with a hob and a preparation table.',
      )
    }}
    <a
      href="https://jjc.cqupt.edu.cn/__local/C/02/95/B6C7DCBB11812B404BC15AFEBA9_0318DC07_62F0F.pdf#page=15"
      >{{
        words('学校劳动教育资料', 'University report on practical education')
      }}</a
    >
  </p>
  <p v-if="state.services?.includes('student-kiosk')">
    {{
      words(
        '2023 年信息化服务指南在这栋楼列有学生自助服务终端，可打印成绩单和学籍证明。模型在首层大厅画出一台，机型、尺寸和摆位为示意，现状待核实。',
        'The 2023 IT guide lists a student kiosk here for printing transcripts and enrolment certificates. The model shows one in the ground-floor lobby. Its design, dimensions and position are illustrative. The current installation is unverified.',
      )
    }}
    <a href="https://www.yikaochacha.com/chongqing/7411104.html">{{
      words('2023 级信息化服务指南', '2023 student IT guide')
    }}</a>
  </p>
  <p v-if="active && venueKind(active) === 'class'">
    {{
      words(
        '节次时间取自掌上重邮课表，模拟从周五上午开始。连堂之间的十分钟短休，学生留在座位上。午休时，大部分学生沿过道离开，下午课前陆续回座。周末以自习为主，晚间开放的教室较少。楼层排课和人数为示意。',
        'Bell times follow the CyxbsMobile timetable. The simulation starts on Friday morning. Students stay seated through the ten-minute breaks between paired lessons. Most leave for lunch and walk back to their seats before afternoon classes. Weekends are for independent study, and fewer classrooms open in the evening. Floor schedules and attendance are illustrative.',
      )
    }}
    <a
      href="https://github.com/RedrockMobile/CyxbsMobile/blob/a811a37fc633383318faab6710f7284597886a68/cyxbs-pages/course/api/src/commonMain/kotlin/com/cyxbs/pages/course/api/CourseUtils.kt#L25-L57"
      >{{ words('查看节次时间', 'Timetable source') }}</a
    >
    ·
    <a
      href="https://www.cqupt.edu.cn/__local/6/77/35/030BC5BB3EB8D927D67ABDA31ED_023C1745_1C0152.pdf?e=.pdf#page=13"
      >{{
        words(
          '校方对空闲教室开放的说明',
          'University report on access to unused classrooms',
        )
      }}</a
    >
  </p>
  <p v-if="active && venueKind(active) === 'lunch'">
    {{
      words(
        '模拟食堂从 06:30 开始备餐，先开供餐台灯，07:00 开门时再开餐桌上方的吊灯。早、中、晚餐时各窗口供餐，两餐之间每层保留一个供餐窗口，其余人员备餐。20:45 开始收拾柜台，21:00 熄灯。灯具、窗口位置和排班为示意。',
        'In the simulation, preparation starts at 06:30 under the counter lights. The lights above the dining tables come on when the hall opens at 07:00. All counters serve at mealtimes. Between meals, one counter per dining floor stays open while the other staff prepare food. Cleanup starts at 20:45 and the lights go out at 21:00. Light fittings, counter positions and shifts are illustrative.',
      )
    }}
  </p>
  <p v-if="active && venueKind(active) === 'reading'">
    {{
      words(
        '共用阅览桌两侧各坐两人，中央设桌灯，桌边留出取书通道。家具数量和摆位为示意。模拟开馆前一刻钟开始亮灯，07:00 接待读者，22:00 闭馆熄灯。实际开放时间待核实。',
        'Shared reading tables seat two readers on each side, with a central light and an aisle to the shelves. Fittings, furniture counts and positions are illustrative. In the simulation, lights start coming on at 06:45, readers enter at 07:00 and the lights go out at closing time at 22:00. Current library hours await verification.',
      )
    }}
  </p>
</template>
