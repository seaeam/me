<script setup lang="ts">
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
  scene: { active },
} = useCampusPage()
</script>

<template>
  <p v-if="active?.floorFacilities?.[2] === 'drawing-studio'">
    {{
      words(
        '2025 年学校专升本考查通知将动画专业的素描考场设在八教 8231，要求考生自带四开画板或画夹。模型按房号将教室放在二楼。房间在楼层内的位置、画架和画凳的数量、静物台的摆放均为示意。',
        'The university’s 2025 transfer admissions notice assigned the animation drawing exam to room 8231 and asked candidates to bring a board or portfolio for quarter-sheet paper. The model infers the second floor from the room number. The room’s position on that floor, the number of easels and stools, and the placement of the still-life table are illustrative.',
      )
    }}
    <a href="https://www.hlsok.com/cq/news/72030.html">{{
      words('2025 年素描考场通知（转载）', '2025 drawing exam notice (reprint)')
    }}</a>
  </p>
  <p v-if="active?.teachingFacility === 'media-lab'">
    {{
      words(
        '2026 年学校复试公告列出八教三楼的三间传媒机房，房号为 8321、8331 和 8332。模型为每个座位配置一台电脑，房间在楼层内的位置、机位数和桌椅间距为示意。',
        'The university’s 2026 admissions notice lists three media computer labs on the third floor of Building 8 — rooms 8321, 8331 and 8332. The model shows a computer at each seat. Room positions on the floor, workstation counts and furniture spacing are illustrative.',
      )
    }}
    <a href="https://cmsy.cqupt.edu.cn/">{{
      words('重邮传媒实验中心', 'CQUPT Media Experiment Centre')
    }}</a>
    ·
    <a href="https://kaoyan.xdf.cn/202407/13861558.html">{{
      words('2024 年校方复试公告（转载）', '2024 university notice (reprint)')
    }}</a>
    ·
    <a
      href="https://www.chinakaoyan.com/graduate/info/nid/668027/schoolID/751.shtml"
      >{{
        words(
          '2026 年校方复试安排（转载）',
          '2026 university timetable (reprint)',
        )
      }}</a
    >
  </p>
  <p v-if="active?.teachingFacility === 'smart-classroom'">
    {{
      words(
        '校基金会的项目评估记录了三教、四教使用的智慧黑板、书写板和教学实物展台。首层剖面展示一间配有这些设备的教室，房间位置和尺寸为示意。',
        'The university foundation lists interactive boards, writing boards and document cameras in Teaching Buildings 3 and 4. The ground-floor cutaway shows an example. Its location and dimensions are illustrative.',
      )
    }}
    <a
      href="https://jyjjh.cqupt.edu.cn/__local/A/86/C8/1E85B55E21EC2D062A0258C63AE_F4DB0C4A_380166.pdf#page=7"
      >{{
        words('校基金会设备清单', 'University foundation equipment list')
      }}</a
    >
  </p>
  <p v-if="active?.name === '第四教学楼'">
    {{
      words(
        '《重庆日报》记载了 4301 智慧教室的电子电路公开课。模型按房号在三层安排分组教室，桌组和显示屏的位置为示意。',
        'Chongqing Daily reports an electronics class in smart classroom 4301. The model infers the third floor from the room number and illustrates a possible layout for group desks and displays.',
      )
    }}
    <a href="https://epaper.cqrb.cn/cqrb/2025-09/01/004/cqrb20250901004.pdf">{{
      words('重庆日报现场报道', 'Chongqing Daily report')
    }}</a>
  </p>
  <p v-if="active?.name === '长波楼'">
    {{
      words(
        '校方教师主页将惯性传感与系统实验室列在长波楼 1122。首层传感器转台和相邻工作台用于说明实验流程，具体位置与设备为示意。',
        'A university staff profile lists the Inertial Sensing and Systems Laboratory in Changbo Hall, room 1122. The ground-floor turntable and adjacent benches illustrate how a sensor might be tested. Their positions and equipment are modelled.',
      )
    }}
    <a
      href="https://faculty.cqupt.edu.cn/luyongle/en/jsxx/52550/jsxx/jsxx.htm"
      >{{ words('校方教师主页', 'University staff profile') }}</a
    >
  </p>
  <p v-if="active?.teachingFacility === 'yifu-forum'">
    {{
      words(
        '重邮 2026 年 10 月的会场照片中，讲台居中，主屏两侧各有一块小屏。听众席和排桌沿弧线逐级升高。模型将报告厅放在逸夫楼西侧弧形楼翼的首层作示意，实际楼层、尺寸和席位数待核实。工作日上午、下午可预约讲座；当天是否开讲、开场时间和到场人数由模拟生成。',
        'An October 2026 university photograph shows a central lectern, a main screen flanked by two smaller displays, and curved tiers of desks and seats. The model illustrates the hall on the ground floor of the rounded west wing. Its actual floor, dimensions and seat count are unverified. The simulation varies morning and afternoon bookings, start times and attendance on weekdays.',
      )
    }}
    <a href="https://www.cqnews.net/web/content_1560710750293278720.html">{{
      words('重邮拍摄的会议现场', 'University photograph of the hall')
    }}</a>
  </p>
  <p v-if="active?.floorFacilities?.[2] === 'yifu-meetings'">
    {{
      words(
        '公开活动报道记载了逸夫楼的 205 和 211 会议室。205 的面对面长桌、桌面话筒、后排旁听席和投影幕参考 2018 年座谈会照片。模型按房号将两间画在二层，具体位置、尺寸、现有陈设及 211 的桌椅摆放为示意。',
        'University reports identify meeting rooms 205 and 211. Room 205’s facing desks, microphones, observer rows and projection screen follow a 2018 photograph. The model infers the second floor from the room numbers. Room positions, dimensions, current furnishings and the table layout in room 211 are illustrative.',
      )
    }}
    <a href="https://news.xiyou.edu.cn/info/1002/14269.htm">{{
      words('205 会议室照片', 'Room 205 photograph')
    }}</a>
    ·
    <a href="https://scie.cqupt.edu.cn/">{{
      words('通信学院活动报道', 'Communications school reports')
    }}</a>
  </p>
  <p v-if="active?.teachingFacility === 'lecture-hall'">
    {{
      words(
        '校方讲座通知将报告厅标在老图书馆入口处。讲台、投影幕和排桌参考现场照片，房间尺寸、朝向和座位数为估算。',
        'The university places the lecture hall at the Old Library entrance. The lectern, projection screen and rows of desks follow an event photograph. Room dimensions, orientation and seat count are estimates.',
      )
    }}
    <a href="https://scie.cqupt.edu.cn/info/1632/29843.htm">{{
      words('校方讲座通知', 'University lecture notice')
    }}</a>
    ·
    <a
      href="https://www.cqzgd.gov.cn/h5/article/1384222717525815298/h5/content_1384222717525815298.html"
      >{{ words('报告厅现场照片', 'Photograph of the lecture hall') }}</a
    >
  </p>
  <p v-if="active?.teachingFacility === 'group-classroom'">
    {{
      words(
        '五教设有智慧教室。《重庆日报》曾在重邮采访一间分组研讨教室，师生围桌而坐，每桌配一块智慧屏。报道未注明房号。模型用五教首层展示这种布置，桌椅尺寸为示意。',
        'Building 5 has smart classrooms. A Chongqing Daily reporter visited a room on campus where groups sat around tables, each with its own screen. The report gives no room number. The model illustrates this layout on the ground floor of Building 5, with estimated furniture dimensions.',
      )
    }}
    <a href="https://cqgjxh.com/bygj/shownews.php?id=2606">{{
      words('校方教学建设记录', 'University teaching facilities report')
    }}</a>
    ·
    <a
      href="https://news.cqupt.edu.cn/cquptCampus/subpages/pdf/pdf/2022/重庆邮电大学2022年度外媒报道合集.pdf#page=42"
      >{{ words('重邮课堂现场报道', 'Campus classroom report') }}</a
    >
  </p>
</template>
