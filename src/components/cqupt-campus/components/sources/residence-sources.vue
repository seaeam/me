<script setup lang="ts">
import { undergraduateHall } from '../../sim/residence-hours'
import { welcomeGuide } from '../../data/campus-notes'
import { useCampusPage } from '../../hooks/use-campus-page'

const {
  locale: { words },
  scene: { active },
  selection: { roomSizes, balconyHall, zhixingRoom, mingliRoom },
} = useCampusPage()
</script>

<template>
  <p v-if="active?.id === 'chongwen-gate'">
    <a
      href="https://commons.wikimedia.org/wiki/File:Chongwen_Gate_Chongqing_University_of_Posts_and_Telecommunications.jpg"
      >{{
        words(
          '崇文门实景照片 · Junyi Lou 摄',
          'Chongwen Gate photograph by Junyi Lou',
        )
      }}</a
    >
    ·
    <a href="https://cykkgs.cqupt.edu.cn/article/68">{{
      words(
        '校方公布的崇文路门址',
        'University notice identifying the gate on Chongwen Road',
      )
    }}</a>
  </p>
  <p v-if="active?.id === 'tengfei-gate'">
    <a
      href="https://commons.wikimedia.org/wiki/File:Tengfei_Gate_Chongqing_University_of_Posts_and_Telecommunications.jpg"
      >{{
        words(
          '腾飞门实景照片 · Junyi Lou 摄',
          'Tengfei Gate photograph by Junyi Lou',
        )
      }}</a
    >
  </p>

  <p v-if="active?.entrancePhoto">
    {{
      active.formerNumber === 9
        ? words(
            '迎新照片中，原 9 栋门牌下方是入口，两侧各有一扇格窗。',
            'The welcome-guide photograph shows the entrance beneath the former Hall 9 sign, with a gridded window on each side.',
          )
        : words(
            '原 10 栋的门牌在雨棚正面，右侧格窗向外突出。',
            'At former Hall 10 the sign sits on the canopy, with a projecting window bay on the right.',
          )
    }}
    {{
      words(
        '模型按照片绘出门前的短台阶，门位和尺寸为估算。',
        'The short entrance steps follow the photograph. The doorway position and dimensions are estimated.',
      )
    }}
    <a
      :href="
        welcomeGuide +
        'assets/img/Strategy/xueshengsushe/' +
        active.entrancePhoto
      ">
      {{
        words(
          '原 ' + active.formerNumber + ' 栋入口照片',
          'Former Hall ' + active.formerNumber + ' entrance photograph',
        )
      }}
    </a>
  </p>
  <p v-if="active && undergraduateHall(active)">
    {{
      words(
        '模型参考住校生的记录安排熄灯。周日至周四，各寝室最晚在 23:30 关主灯，周五、周六延至零点。深夜偶尔有几扇窗透着微光。点开剖面能看到，临窗寝室关掉主灯后，书桌上的小灯只照亮桌面。灯具位置为示意，各楼实际作息可能不同。',
        'In the model, the last room lights go out by 23:30 on Sunday through Thursday and by midnight on Friday and Saturday. A few windows may still glow faintly overnight. In the cutaway, a small lamp in a room by one of these windows casts light on the desk after the ceiling light goes out. The fittings are illustrative. The times follow student accounts and can vary by hall.',
      )
    }}
    <a href="https://colleges.chat/universities/chong-qing-you-dian-da-xue/">{{
      words('学生住宿记录', 'Student accounts')
    }}</a>
  </p>
  <p v-if="mingliRoom">
    {{
      words(
        '红岩网校 2019 年迎新指南记录了明理苑的六人间和独立卫浴。示例寝室按照片将两组上下铺和两组上床下桌沿墙布置。房间尺寸、卫浴位置和各层房型分布为估算。',
        'Redrock’s 2019 welcome guide documents six-bed rooms with private bathrooms at Mingli. Its photographs show a bunk and a loft with desks on each side. Room dimensions, bathroom location and the distribution of room types across floors are illustrative.',
      )
    }}
    <a
      :href="welcomeGuide + 'components/strategy/xsssCarousel/mingliyuan.vue'"
      >{{ words('明理苑住宿指南', 'Mingli residence guide') }}</a
    >
    ·
    <a :href="welcomeGuide + 'assets/img/Strategy/xueshengsushe/ml5.jpg'">{{
      words('寝室实景照片', 'Room photograph')
    }}</a>
    <template v-if="active?.name === '明理苑2舍'">
      ·
      <a
        href="https://news.cqupt.edu.cn/#/xwzx/article/27cebd10840111f1b876d5bf54c80b9d"
        >{{ words('校方寝室报道', 'University residence report') }}</a
      >
    </template>
  </p>
  <p v-else-if="zhixingRoom">
    {{
      zhixingRoom.layout === 'shared-table'
        ? words(
            '2019 年迎新照片中，两组上下铺之间摆着一张合用长桌。指南记载这类四人间使用楼层公共卫浴。剖面按照片摆放床桌，房间尺寸和数量为估算。',
            'The 2019 welcome photograph shows a shared table between two bunks. The guide describes four-bed rooms with communal bathrooms on each floor. The cutaway follows the furniture arrangement. Room dimensions and counts are estimates.',
          )
        : words(
            '迎新指南把原 15、16 栋列为带阳台和独立卫浴的六人间。示例寝室参照 2019 年照片，在过道两边布置上下铺、书桌和上铺。房间尺寸和数量为估算。',
            'The welcome guide records six-bed rooms with balconies and private bathrooms in former Halls 15 and 16. The cutaway follows the 2019 photograph, with bunks and loft beds with desks on either side of the aisle. Room dimensions and counts are estimates.',
          )
    }}
    <a
      :href="welcomeGuide + 'components/strategy/xsssCarousel/zhixingyuan.vue'"
      >{{ words('知行苑住宿指南', 'Zhixing residence guide') }}</a
    >
    ·
    <a
      :href="
        welcomeGuide + 'assets/img/Strategy/xueshengsushe/' + zhixingRoom.photo
      "
      >{{ words('寝室实景照片', 'Room photograph') }}</a
    >
  </p>
  <p v-else-if="balconyHall">
    {{
      balconyHall.size === 4
        ? words(
            '原第 35 栋的批复列有四人间。剖面参考宁静苑迎新照片，四张上床下桌分列过道两边。',
            'The approval for former Building 35 records four-bed rooms. The cutaway follows a Ningjing welcome-guide photograph, with two loft beds and desks on each side of the aisle.',
          )
        : words(
            '这栋公寓的批复列有六人间。剖面参考兴业苑迎新指南，每侧一组上下铺、一组上床下桌。',
            'The approval for this hall records six-bed rooms. Following the Xingye welcome guide, the cutaway has a bunk and a loft bed with desks on each side of the aisle.',
          )
    }}
    {{
      words(
        '独立卫浴和洗衣阳台参考 2019 年实景。房间数量、尺寸和楼层排列为示意。',
        'The private bathroom and wash balcony follow the 2019 guide. Room counts, dimensions and floor layouts are illustrative.',
      )
    }}
    <a
      :href="
        'https://fzggw.cq.gov.cn/zwgk/zfxxgkml/jgxx/jgzc/' +
        balconyHall.approval +
        '.html'
      "
      >{{ words('该楼房型批复', 'Room capacity approval') }}</a
    >
    ·
    <a
      :href="
        welcomeGuide +
        'components/strategy/xsssCarousel/' +
        balconyHall.guide +
        '.vue'
      "
      >{{ words('迎新住宿指南', 'Residence guide') }}</a
    >
    ·
    <a
      :href="
        welcomeGuide + 'assets/img/Strategy/xueshengsushe/' + balconyHall.photo
      "
      >{{ words('迎新实景照片', 'Guide photograph') }}</a
    >
  </p>
  <p v-else-if="roomSizes">
    {{
      words(
        '各舍房型取自公开批复。每层的房间排列和家具位置为示意。',
        'Room capacities follow the published approval. Room arrangements and furniture positions are illustrative.',
      )
    }}
    <a
      href="https://fzggw.cq.gov.cn/zwgk/zfxxgkml/jgxx/jgzc/202309/t20230912_12329601.html"
      >{{ words('明志苑房型依据', 'Mingzhi room capacities') }}</a
    >
  </p>
</template>
