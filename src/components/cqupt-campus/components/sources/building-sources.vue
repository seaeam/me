<script setup lang="ts">
import { placeName } from '../../data/landmarks'
import { welcomeGuide } from '../../data/campus-notes'
import { heightNote } from '../../data/campus-notes'
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
  scene: { active },
} = useCampusPage()
</script>

<template>
  <p v-if="active && !active.mobile">
    {{ heightNote(active, words) }}
    <template v-if="active.id === 'chunhua-qiushi-square'">
      <a
        href="https://github.com/RedrockTeam/welcome2018/blob/5abad33ad65173b4cd002b48cb656d75b3ef59fc/pc/img/3.629af94b.png"
        >{{ words('红岩网校广场实景', 'Redrock welcome photograph') }}</a
      >
      ·
      <a href="https://www.sohu.com/a/253741345_742223">{{
        words('重邮青年的广场导览', 'Campus youth guide to the square')
      }}</a>
      ·
      <a
        href="https://www.arcgis.com/apps/mapviewer/index.html?layers=10df2279f9684e4a9f6a7f08febac2a9&amp;center=106.60272,29.53451&amp;level=19"
        >{{ words('广场卫星影像', 'Overhead imagery of the square') }}</a
      >
    </template>
    <template v-if="active.storeyPhoto">
      <a
        :href="
          welcomeGuide +
          'assets/img/Strategy/xueshengsushe/' +
          active.storeyPhoto
        "
        >{{ words('楼栋实景照片', 'Building photograph') }}</a
      >
    </template>
    <template v-if="active.storeyReference">
      <a :href="'https://www.openstreetmap.org/' + active.id">{{
        words('地图原始标注', 'Original map record')
      }}</a>
      ·
      <a :href="active.storeyReference">{{
        words('层高估算参考', 'Storey height reference')
      }}</a>
    </template>
    <a v-if="active.levelsReference" :href="active.levelsReference">{{
      words('市教委公寓记录', 'Municipal residence records')
    }}</a>
  </p>
  <p v-if="active?.ambiguousName">
    {{
      words(
        '原地图把多栋公寓都标为“' +
          active.ambiguousName +
          '”。这栋楼的门牌号待核实，图中用附近地标和方位区分。',
        'Several apartment buildings share the map label “' +
          placeName({ name: active.ambiguousName }, 'en') +
          '”. The building number is unconfirmed. Its label here gives the direction from a nearby landmark.',
      )
    }}
    <a :href="'https://www.openstreetmap.org/' + active.id">{{
      words('查看原地图标注', 'Original map label')
    }}</a>
  </p>
  <p v-if="active?.nameSource === 'shuttle-basemap'">
    {{
      words(
        '楼号取自掌上重邮校车底图，按建筑轮廓、相邻道路和楼栋排列配对。底图未标注测绘日期。',
        'Building numbers follow the Handheld CQUPT shuttle map. Outlines, adjacent streets and the order of buildings were used to match its labels. The map does not give a survey date.',
      )
    }}
    <a
      href="https://cdn.redrock.team/schoolbus/33c404bc3634b1c266c74e3a8753e2df.png"
      >{{ words('查看校车底图', 'Shuttle base map') }}</a
    >
  </p>
  <p v-if="active?.formerNumber">
    {{
      words(
        '苑名和原公寓楼号据红岩网校 2019 级迎新地图，按相邻楼栋的排列与公开轮廓配对。',
        'Residence names and former building numbers follow the 2019 Redrock welcome map. Their order was matched to the mapped footprints.',
      )
    }}
    <a
      href="https://github.com/RedrockTeam/welcome-2019-PC/blob/d890ed7a05814c9fc833a66ae1f9fbdd47815b8e/src/assets/img/Map/map.jpg"
      >{{ words('查看迎新地图', 'Welcome map') }}</a
    >
    <span v-if="active.mapNameNode"> · </span>
    <a
      v-if="active.mapNameNode"
      :href="'https://www.openstreetmap.org/node/' + active.mapNameNode"
      >{{ words('查看原地图标注', 'Original map label') }}</a
    >
  </p>
  <p v-if="active?.footprintSource === 'historical-osm'">
    {{
      words(
        '食堂的位置与迎新地图一致。外墙沿用 2021 年地图轮廓，改造后的边界和餐位布置待核实。',
        'The location agrees with the welcome map. The exterior follows the 2021 footprint. The outline after renovation and the seating layout remain unverified.',
      )
    }}
    <a
      :href="
        'https://www.openstreetmap.org/way/' + active.formerWay + '/history'
      "
      >{{ words('历史轮廓', 'Historical footprint') }}</a
    >
    ·
    <a
      href="https://scjgj.cq.gov.cn/zz/naq/zwgk/fdzdgknr_146781/xzxk_146787/xzspjg/202508/t20250819_14913828.html"
      >{{ words('餐饮许可', 'Food service licence') }}</a
    >
    ·
    <a
      href="https://cq.cri.cn/n/20260928/af65329d-687d-48e5-8e36-6ce0a0b8e983.html"
      >{{ words('二楼活动报道', 'Second-floor event') }}</a
    >
  </p>
  <p v-if="active?.footprintSource === 'overture-reconstruction'">
    {{
      words(
        '楼名与历史地图核对，外墙按公开楼翼轮廓补绘。楼翼之间的连接和局部边界为估算。',
        'The name follows the historical map. The exterior follows mapped wings, with estimated connections and local boundaries.',
      )
    }}
    <a
      :href="
        'https://www.openstreetmap.org/way/' + active.formerWay + '/history'
      "
      >{{ words('这栋楼的历史地图', 'Building map history') }}</a
    >
  </p>
  <p v-if="active?.id === 'new-administration-building'">
    {{
      words(
        '新行政楼位于数字图书馆旁。学校公告记载一楼设有会议室，教育信息化办公室位于四楼。剖面将办事大厅设在一层入口，二、三层分别模拟档案办理和项目会商。两栋楼的分界及各室尺寸为估算。',
        'The New Administration Building adjoins the Digital Library. University records place a meeting room on the ground floor and the IT office on the fourth. The model places a public service hall at the entrance, records services on the second floor and project meeting rooms on the third. The wing boundary and room dimensions are estimates.',
      )
    }}
    <a href="https://cykkgs.cqupt.edu.cn/article/42">{{
      words('一楼会议室依据', 'Ground-floor meeting room')
    }}</a>
    ·
    <a href="https://xxb.cqupt.edu.cn/">{{
      words('四楼办公地点', 'Fourth-floor office')
    }}</a>
  </p>
  <p v-if="active?.floorFacilitiesSource === '2022-graduate-registration'">
    {{
      words(
        '2022 级研究生报到通知记载了这栋楼的首层会议室。模型中的桌椅和会议室在楼层内的位置为示意。',
        'The 2022 graduate registration notice lists a ground-floor meeting room in this building. Its furniture and position on the floor are illustrative.',
      )
    }}
    <a href="https://www.chinakaoyan.com/info/article/id/468091.shtml">{{
      words('研究生报到通知', 'Graduate registration notice')
    }}</a>
  </p>
  <p v-if="active?.name === '经济管理学院'">
    {{
      words(
        '五楼会议室见学院 2026 年活动报道，六楼阅览室见 2022 级研究生报到通知。房间在本层的位置和家具摆放为示意。',
        'A 2026 university report places the meeting room on 5F. The 2022 graduate registration notice lists the reading room on 6F. Their positions on each floor and the furniture arrangements are illustrative.',
      )
    }}
    <a href="https://jgxy.cqupt.edu.cn/info/1013/22791.htm">{{
      words('学院活动报道', 'School event report')
    }}</a>
    ·
    <a href="https://www.chinakaoyan.com/info/article/id/468091.shtml">{{
      words('研究生报到通知', 'Graduate registration notice')
    }}</a>
  </p>
</template>
