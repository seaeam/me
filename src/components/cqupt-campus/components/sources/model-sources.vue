<script setup lang="ts">
import { outdoorStudentSample } from '../../data/campus-population'
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
  scene: { active },
  selection: { selectedStops },
} = useCampusPage()
</script>

<template>
  <p>
    {{
      words(
        '重邮 2027 年研究生报考指南列有在校学生约 3.2 万人。按每 50 名在校生取一个步行样本，整幅图共安排约 ' +
          outdoorStudentSample +
          ' 名行人分时出行。模型在晚间保留散步和返宿人流，23:00 后陆续减少出行。各时段人数和楼内上座率为模拟值。',
        'CQUPT’s 2027 graduate admissions guide reports about 32,000 students. The map samples one walker per 50 enrolled students, giving approximately ' +
          outdoorStudentSample +
          ' walkers who travel at different times. Evening walks and trips back to the halls continue after dark. Fewer people set out after 23:00. Foot traffic and room occupancy are simulated.',
      )
    }}
    <a href="https://m.chinakaoyan.com/info/article/id/675403.shtml">{{
      words('研究生报考指南', 'Graduate admissions guide')
    }}</a>
  </p>
  <p>
    {{
      words(
        '长按快进按钮或按 Shift+N，可比较同一时刻的 12 月 4 日（工作日）、12 月 5 日（周末）和 1 月 1 日（元旦）。2027 年的假期和调休上班日依照国务院办公厅公布的日期安排，教室在休息日开放自习。',
        'Hold the time button or press Shift+N to compare the same time on 4 December (workday), 5 December (weekend), or 1 January (New Year’s Day). The 2027 calendar follows the State Council’s public holidays and make-up working days. Classrooms host independent study on days off.',
      )
    }}
    <a href="https://www.forestry.gov.cn/lyj/1/szxx/20261105/695102.html">{{
      words('2027 年放假安排', '2027 holiday calendar')
    }}</a>
  </p>
  <p>
    {{
      words(
        '地图首次打开时会生成世界种子。保留地址中的 seed 参数，重新打开就能重看这个校园同一天的天气、车辆班次和活动安排。换一天，来上课、坐校车或去游泳的人也会变。',
        'The map generates a world seed on your first visit. Keep the seed in the address to replay that campus’s weather, traffic and activities on the same date. On another day, a different mix of people comes to class, takes the shuttle or goes swimming.',
      )
    }}
  </p>
  <p v-if="active?.name === '宜伦楼'">
    {{
      words(
        '学校教师主页列有宜伦楼 304 办公室。剖面据数统学院的教学工作设置答疑桌、草图板和办公区，位置与陈设均为示意。',
        'A faculty profile lists an office in Room 304 of Yilun Building. The consultation tables, graph boards and offices illustrate the work of the mathematics and statistics faculty. Their positions and furnishings are simulated.',
      )
    }}
    <a href="https://faculty.cqupt.edu.cn/lizhenkun/zh_CN/index.htm">{{
      words('数统学院教师主页', 'Faculty profile')
    }}</a>
  </p>
  <p v-if="active?.name === '重庆邮电大学雨红莲'">
    {{
      words(
        '校报记载了雨红莲广场的志愿活动。楼内的登记桌、可移动展板和活动手册用于模拟一次校园展览。',
        'The university newspaper records volunteer activities on Yuhonglian Square. The indoor sign-in desk, movable panels and programmes are set up for a fictional campus exhibition.',
      )
    }}
    <a
      href="https://xcb.cqupt.edu.cn/__local/F/FC/87/FBCF921DBDE7C2594220EEC815C_FAC598A9_1B5663.pdf#page=3"
      >{{ words('校报活动报道', 'University newspaper') }}</a
    >
  </p>
  <p v-if="active?.name === '数字图书馆'">
    {{
      words(
        '本科教学质量报告记载校图书馆系统使用 RFID 管理馆藏。剖面将自助借还、电子文献检索和有声资料安排在不同区域，席位数量和设备位置为示意。',
        'The university teaching quality report describes RFID use across the university library system. The cutaway illustrates separate areas for self-service loans, electronic journals and audio materials. Equipment locations and seat counts are simulated.',
      )
    }}
    <a
      href="https://www.cqupt.edu.cn/__local/6/77/35/030BC5BB3EB8D927D67ABDA31ED_023C1745_1C0152.pdf?e=.pdf#page=12"
      >{{
        words('本科教学质量报告', 'Undergraduate teaching quality report')
      }}</a
    >
  </p>
  <p v-if="active?.fullLine">
    <strong>{{
      words(
        active.lineNumber + ' 号线全线站序',
        'Line ' + active.lineNumber + ' stops',
      )
    }}</strong>
    {{ selectedStops.map((s) => words(s.name, s.english)).join(' → ') }}
  </p>
</template>
