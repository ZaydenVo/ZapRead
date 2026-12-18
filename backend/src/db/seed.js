import bcrypt from 'bcrypt';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './database.js';
import { slugify } from '../utils/slugify.js';

const SAMPLE_STORIES = [
  {
    title: 'Hành Trình Về Phương Đông',
    author: 'Lâm Phong',
    genre: 'Tiên Hiệp',
    status: 'ongoing',
    cover_url: 'https://images.example.com/covers/phuong-dong.jpg',
    description:
      'Thiếu niên mồ côi Trần Minh rời khỏi ngôi làng ven núi để tìm lại mảnh ngọc bội thất lạc của gia tộc, vô tình bước chân vào con đường tu luyện đầy biến cố nơi phương Đông cổ xưa.',
    views: 1240,
    chapters: [
      {
        chapter_number: 1,
        title: 'Đêm Rời Làng Thanh Vân',
        content: [
          'Sương đêm buông xuống thung lũng Thanh Vân dày đặc như một tấm lụa trắng xóa, che lấp những mái nhà tranh nằm nép mình bên triền đá. Trên con đường mòn dẫn ra khỏi làng, Trần Minh siết chặt quai túi vải trên vai, ngoái đầu nhìn lại ngọn đèn dầu leo lắt nơi căn nhà cuối xóm lần cuối.',
          'Mười sáu năm sống ở nơi hẻo lánh này, thứ duy nhất cậu giữ lại được từ cha mẹ là nửa mảnh ngọc bội màu xanh lục đã sứt mẻ một góc. Mỗi khi trăng tròn, đường vân mảnh mai trên mặt ngọc lại phát ra thứ ánh sáng dịu nhẹ như đang gọi mời về một nơi rất xa phía chân trời Đông.',
          'Lão trưởng thôn từng dặn cậu đừng bao giờ rời khỏi dãy núi sương mù, bởi thế giới bên ngoài đầy rẫy những kẻ săn đuổi linh thạch và các tông môn tranh giành địa bàn. Thế nhưng mùa đông năm nay, dấu ấn trên mảnh ngọc bỗng nóng rực như than hồng, khiến Trần Minh hiểu rằng thời gian chờ đợi đã kết thúc.',
          'Cậu hít một hơi thật sâu không khí lạnh buốt, bước qua cột mốc đá phủ đầy rêu xanh. Trước mặt là rừng trúc bạt ngàn rì rào trong gió, mở ra một hành trình mà cậu biết mình sẽ không thể quay đầu lại.'
        ].join('\n\n')
      },
      {
        chapter_number: 2,
        title: 'Quán Trà Bên Bến Sông Sương',
        content: [
          'Sau ba ngày đi bộ xuyên qua rừng trúc, Trần Minh đặt chân tới bến sông Sương khi nắng chiều vừa ngả màu đồng đỏ. Mặt nước phẳng lặng trôi xuôi về hướng Đông, thỉnh thoảng có vài chiếc thuyền nan chở đầy dược liệu cập bến.',
          'Cậu chọn một chiếc bàn gỗ ở góc quán trà ven bờ, gọi một ấm trà gừng nóng và hai chiếc bánh bao. Trong quán lúc này khá đông khách, phần lớn là thương nhân và những người mang kiếm bọc vải thô ngồi lặng lẽ quan sát xung quanh.',
          'Ở bàn kế bên, hai vị khách mặc trường bào màu xám đang thì thầm về di tích cổ vừa xuất hiện sau trận lở đất tại hẻm núi Hắc Thạch. Một người nhắc tới tấm bia đá khắc cổ tự phương Đông và những phù văn giống hệt hoa văn trên mảnh ngọc của Trần Minh.',
          'Cậu vờ cúi đầu nhấp ngụm trà, cố ghi nhớ từng địa danh được nhắc tới. Đúng lúc ấy, một cơn gió mạnh thổi tung rèm cửa quán trà, mang theo mùi hương thảo mộc kỳ lạ và bước chân nhẹ bẫng của một vị khách mới vừa bước vào.'
        ].join('\n\n')
      },
      {
        chapter_number: 3,
        title: 'Bí Ẩn Trong Hẻm Núi Hắc Thạch',
        content: [
          'Bình minh vừa ló rạng, Trần Minh đã theo con đường mòn ngược lên hẻm núi Hắc Thạch. Hai bên vách đá dựng đứng đen bóng như mực, ánh nắng sớm chỉ kịp rọi xuống một dải sáng hẹp ở chính giữa lối đi.',
          'Càng tiến sâu vào bên trong, không khí càng trở nên tĩnh mịch đến lạ thường. Tiếng chim rừng biến mất hoàn toàn, thay vào đó là tiếng gió luồn qua các khe đá nghe như tiếng sáo trầm buồn vọng lại từ lòng đất.',
          'Trước mắt cậu hiện ra một cổng đá đổ nát phủ đầy dây leo cổ thụ. Trên vòm cổng, ba chữ cổ đã mờ một nửa nhưng mảnh ngọc trong túi áo Trần Minh đột ngột rung lên bần bật, tỏa ra quầng sáng xanh bao phủ lấy lòng bàn tay cậu.',
          'Khi cậu thử đặt mảnh ngọc vào hốc đá lõm bên cạnh trụ cổng, toàn bộ mặt đất khẽ rung chuyển. Những bụi rêu lâu năm rơi xuống lả tả, để lộ bậc thang đá dẫn sâu xuống một mật thất chưa từng có dấu chân người hiện đại.'
        ].join('\n\n')
      },
      {
        chapter_number: 4,
        title: 'Tâm Pháp Cổ Trong Mật Thất',
        content: [
          'Ánh sáng từ mảnh ngọc dẫn đường cho Trần Minh đi hết bảy mươi hai bậc thang đá. Căn phòng dưới lòng đất rộng lớn hơn cậu tưởng tượng rất nhiều, trên vòm trần khảm đầy những viên đá phát quang tạo thành hình bầu trời đầy sao.',
          'Ở trung tâm mật thất là một bàn đá cẩm thạch đặt một cuốn sách làm từ lá kim loại mỏng và một thanh đoản kiếm đã phủ bụi thời gian. Khi Trần Minh bước tới gần, những dòng chữ khắc trên lá kim loại tự động sáng lên từng nét một.',
          'Đó là phần mở đầu của bộ tâm pháp "Thanh Mộc Quy Nguyên Quyết", vốn thất truyền từ hơn năm trăm năm trước. Cậu ngồi xếp bằng trước bàn đá, thử điều hòa nhịp thở theo từng câu khẩu quyết hiện ra trước mắt.',
          'Chỉ sau một nén nhang, luồng khí ấm áp từ đan điền bắt đầu lan tỏa khắp kinh mạch, xua tan toàn bộ mệt mỏi suốt những ngày qua. Trần Minh mở mắt ra, nhận thấy thế giới xung quanh trở nên sắc nét hơn bao giờ hết, đánh dấu bước đầu tiên của cậu trên con đường tu hành.'
        ].join('\n\n')
      }
    ]
  },
  {
    title: 'Bản Giao Hưởng Dưới Mưa',
    author: 'Minh Thư',
    genre: 'Ngôn Tình',
    status: 'completed',
    cover_url: 'https://images.example.com/covers/giao-huong-duoi-mua.jpg',
    description:
      'Cuộc gặp gỡ tình cờ giữa cô nghệ sĩ cello trẻ tuổi và chàng kiến trúc sư trầm lặng tại một tiệm cà phê cũ ở Đà Lạt vào mùa mưa tháng Tám.',
    views: 980,
    chapters: [
      {
        chapter_number: 1,
        title: 'Mưa Tháng Tám Ở Phố Dốc',
        content: [
          'Đà Lạt những ngày tháng Tám luôn đón chiều bằng những cơn mưa rả rích không báo trước. An Nhiên ôm chặt hộp đàn cello chạy vội qua con dốc lát đá trơn trượt, mái tóc dài ướt nước dính nhẹ vào gò má ửng đỏ vì lạnh.',
          'Cô đẩy cửa bước vào tiệm cà phê Nốt Trầm nằm khuất sau hàng thông già. Chuông gió bằng đồng trên khung cửa vang lên tiếng leng keng trong trẻo, hòa cùng bản nhạc jazz dịu êm đang phát từ chiếc đĩa than ở quầy gỗ.',
          'Chỉ còn một chiếc bàn trống cạnh khung cửa sổ nhìn ra thung lũng mờ sương, và ở phía đối diện là một người đàn ông đang chăm chú phác thảo trên cuốn sổ da dày. Anh ngẩng đầu lên khi thấy cô loay hoay dựng chiếc hộp đàn cồng kềnh, rồi lặng lẽ kéo chiếc ghế bên cạnh sang một bên để chừa thêm khoảng trống.',
          'Đó là lần đầu tiên An Nhiên nhìn thấy Hoàng Nam. Trong ánh đèn vàng ấm áp của tiệm cà phê, đôi mắt anh trầm tĩnh như mặt hồ sau cơn bão, mang lại cho cô cảm giác bình yên kỳ lạ giữa một buổi chiều xa lạ.'
        ].join('\n\n')
      },
      {
        chapter_number: 2,
        title: 'Những Bản Nháp Không Tên',
        content: [
          'Từ buổi chiều hôm ấy, tiệm cà phê Nốt Trầm trở thành điểm hẹn không lời giữa hai người xa lạ. An Nhiên thường mang theo tập bản nhạc để chuẩn bị cho buổi hòa nhạc mùa thu, còn Hoàng Nam vẫn miệt mài với những bản vẽ nhà hát cộng đồng đang dang dở.',
          'Cuộc trò chuyện đầu tiên của họ bắt đầu từ một tách cacao nóng bị nhân viên mang nhầm bàn. Hoàng Nam nhận ra cô gái đối diện có thói quen gõ nhẹ ngón tay lên mép bàn mỗi khi gặp một đoạn nhạc khó, giống như đang đếm nhịp cùng tiếng mưa rơi ngoài hiên.',
          'Anh kể cho cô nghe về ước mơ thiết kế một không gian âm nhạc mở giữa rừng thông, nơi âm thanh tự nhiên hòa quyện cùng từng nốt đàn mộc mạc. An Nhiên lắng nghe say sưa, lần đầu tiên cảm thấy có người thật sự thấu hiểu nỗi cô đơn của người nghệ sĩ phía sau ánh đèn sân khấu.',
          'Khi cơn mưa ngoài trời tạnh hẳn, cả hai cùng bước ra con đường còn đọng hơi nước. Ánh đèn đường vàng nhạt trải dài trên mặt nhựa ướt, kéo bóng hai người xích lại gần nhau hơn một chút.'
        ].join('\n\n')
      },
      {
        chapter_number: 3,
        title: 'Khoảng Lặng Trước Đêm Diễn',
        content: [
          'Hai tuần trước đêm công diễn tại thành phố, An Nhiên bất ngờ nhận được tin dự án nhà hát của Hoàng Nam bị tạm hoãn vì thiếu kinh phí đầu tư. Anh trở nên ít nói hơn hẳn, dành trọn thời gian để chỉnh sửa lại toàn bộ hồ sơ thiết kế.',
          'Áp lực tập luyện khiến cổ tay An Nhiên đau nhức kéo dài, làm cô nhiều lần chùng bước trước bản concerto khó nhất sự nghiệp. Trong căn phòng tập nhỏ chỉ có tiếng đồng hồ tích tắc, cô nhận được một bưu kiện gửi từ Đà Lạt.',
          'Bên trong là bức vẽ phác thảo sân khấu ngoài trời với hàng ghế gỗ hướng về thung lũng, ở chính giữa có hình bóng một cô gái đang kéo đàn cello dưới ánh trăng. Phía dưới góc giấy chỉ ghi vỏn vẹn một dòng chữ nắn nót: "Đừng dừng lại khi giai điệu đẹp nhất chưa kịp vang lên."',
          'An Nhiên mỉm cười qua làn nước mắt, nhẹ nhàng đặt cây vĩ lên dây đàn. Tiếng cello trầm ấm lại ngân vang, mạnh mẽ và dứt khoát hơn bất kỳ lần tập nào trước đây.'
        ].join('\n\n')
      },
      {
        chapter_number: 4,
        title: 'Khúc Vĩ Thanh Nơi Thung Lũng',
        content: [
          'Đêm diễn mùa thu khép lại trong tràng pháo tay kéo dài không dứt của hàng trăm khán giả tại nhà hát lớn. Khi ánh đèn sân khấu dịu xuống, An Nhiên bước nhanh ra hành lang phía sau hậu trường, nơi mùi hoa bách hợp tỏa hương dịu nhẹ.',
          'Đứng tựa bên khung cửa kính nhìn ra quảng trường lất phất mưa bay chính là Hoàng Nam, trên tay anh cầm một bó hoa cúc họa mi trắng muốt đã hơi ướt nước mưa. Anh mỉm cười chúc mừng cô đã hoàn thành phần trình diễn xuất sắc nhất.',
          'Sau khi dự án kiến trúc được một quỹ văn hóa nhận bảo trợ trở lại, Hoàng Nam quyết định ở lại thành phố cho tới hết mùa thu để hoàn thiện bản thi công cuối cùng. Cả hai không cần những lời hứa hẹn hoa mỹ, chỉ lặng lẽ nắm tay nhau bước qua màn mưa nhẹ.',
          'Ngoài kia, những giọt nước rơi trên mái hiên nhà hát như đang tấu lên khúc dạo đầu cho một bản giao hưởng mới, nơi cả âm nhạc và những bản vẽ đều tìm thấy bến đỗ bình yên của riêng mình.'
        ].join('\n\n')
      }
    ]
  },
  {
    title: 'Mật Mã Thành Phố Ngầm',
    author: 'Quốc Bảo',
    genre: 'Trinh Thám',
    status: 'ongoing',
    cover_url: 'https://images.example.com/covers/mat-ma-thanh-pho-ngam.jpg',
    description:
      'Thanh tra Khải Nguyên lần theo chuỗi ký hiệu bí ẩn xuất hiện trên các công trình bỏ hoang để giải mã một vụ mất tích diễn ra từ hai mươi năm trước.',
    views: 765,
    chapters: [
      {
        chapter_number: 1,
        title: 'Ký Hiệu Dưới Chân Cầu Sắt',
        content: [
          'Ba giờ sáng, tiếng còi tàu hàng vọng lại từ ga cũ khiến màn sương trên sông Cấm khẽ rung động. Thanh tra Khải Nguyên bật đèn pin, chiếu thẳng vào bức tường bê tông ẩm mốc dưới chân nhịp cầu sắt số bốn.',
          'Trên nền xi măng loang lổ vết nước là một dãy ký tự hình học được khắc sâu bằng mũi dao sắc, bên dưới có ba con số 04-11-26 giống hệt những gì đội điều tra từng tìm thấy tại nhà máy dệt bỏ hoang hồi tuần trước.',
          'Điều kỳ lạ là khu vực này luôn có bảo vệ tuần tra suốt đêm và hệ thống camera ở hai đầu cầu không ghi nhận bất kỳ bóng người nào ra vào trong khoảng thời gian từ nửa đêm đến rạng sáng.',
          'Khải Nguyên chụp lại toàn bộ dấu vết rồi rút từ túi áo ra cuốn sổ ghi chép cũ của người tiền nhiệm. Khi đối chiếu vị trí ba ký hiệu đã xuất hiện trên bản đồ thành phố, anh nhận ra chúng nối với nhau thành một đường thẳng hướng thẳng về hệ thống cống thoát nước cổ xây từ đầu thế kỷ trước.'
        ].join('\n\n')
      },
      {
        chapter_number: 2,
        title: 'Bản Đồ Đường Hầm Bị Lãng Quên',
        content: [
          'Sáng hôm sau, Khải Nguyên tìm đến kho lưu trữ bản vẽ kỹ thuật đô thị ở tầng hầm tòa nhà sở quy hoạch. Mùi giấy cũ và bụi thời gian tràn ngập căn phòng rộng với hàng dãy tủ sắt kéo dài hun hút.',
          'Sau gần bốn tiếng lật tìm trong đống hồ sơ đã ố vàng, anh phát hiện một tấm bản đồ gấp tư không có số hiệu lưu trữ, bên góc phải đóng dấu mực đỏ đã nhòe với dòng chữ "Tuyến kỹ thuật số 0".',
          'Theo bản đồ này, bên dưới khu trung tâm cũ từng tồn tại một mạng lưới hành lang bảo trì dài hơn năm cây số, nhưng toàn bộ lối xuống đều bị lấp kín sau trận ngập lịch sử cách đây hai mươi năm.',
          'Đáng chú ý hơn, ngay tại nút giao chính giữa mạng lưới đường hầm có đánh dấu một khoang kỹ thuật hình bát giác. Khải Nguyên nhận ra tọa độ của khoang này trùng khớp hoàn toàn với vị trí ngôi nhà cuối cùng mà nhà báo Duy Hưng ghé qua trước đêm ông mất tích.'
        ].join('\n\n')
      },
      {
        chapter_number: 3,
        title: 'Tiếng Vọng Từ Khoang Bát Giác',
        content: [
          'Được sự hỗ trợ của đội kỹ thuật, Khải Nguyên cùng hai đồng sự mở được nắp hầm thép ẩn sau bức tường gạch giả trong nhà kho cũ của bến cảng. Luồng khí lạnh và khô ráo bất ngờ phả lên từ phía dưới, chứng tỏ hệ thống thông gió bên trong vẫn còn hoạt động.',
          'Họ lần lượt trèo xuống thang sắt dài gần mười mét. Ánh đèn pin quét qua những bức tường gạch nung còn nguyên vẹn đến kinh ngạc, trên mặt sàn bê tông gần như không có bùn đất mà chỉ phủ một lớp bụi mỏng.',
          'Đi sâu thêm ba trăm mét, trước mắt nhóm điều tra hiện ra cánh cửa sắt nặng nề của khoang bát giác đã hé mở một khe hẹp. Trên bàn làm việc bằng thép giữa phòng, một chiếc máy ghi âm băng từ cũ kỹ vẫn nằm nguyên vị trí cùng tập hồ sơ bọc ni lông cẩn thận.',
          'Khải Nguyên đeo găng tay, cẩn thận nhấn nút phát trên chiếc máy ghi âm. Giữa không gian tĩnh lặng tuyệt đối dưới lòng thành phố, giọng nói quen thuộc của nhà báo Duy Hưng chậm rãi vang lên, mở đầu cho lời giải đáp của bí ẩn kéo dài suốt hai thập kỷ.'
        ].join('\n\n')
      }
    ]
  }
];

export async function seedDatabase(db) {
  const adminPasswordHash = await bcrypt.hash('admin123', 10);

  const existingAdminResult = await db.execute({
    sql: 'SELECT id FROM users WHERE username = ? OR email = ?',
    args: ['admin', 'admin@zapread.local']
  });

  if (existingAdminResult.rows.length === 0) {
    await db.execute({
      sql: "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
      args: ['admin', 'admin@zapread.local', adminPasswordHash]
    });
  }

  const tx = await db.transaction('write');
  try {
    for (const storyData of SAMPLE_STORIES) {
      const slug = slugify(storyData.title);
      const existingStoryResult = await tx.execute({
        sql: 'SELECT id FROM stories WHERE slug = ?',
        args: [slug]
      });
      if (existingStoryResult.rows.length > 0) {
        continue;
      }

      const storyResult = await tx.execute({
        sql: `INSERT INTO stories (title, slug, author, description, cover_url, status, genre, views)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          storyData.title,
          slug,
          storyData.author,
          storyData.description,
          storyData.cover_url,
          storyData.status,
          storyData.genre,
          storyData.views
        ]
      });

      const storyId = Number(storyResult.lastInsertRowid);

      for (const chapterData of storyData.chapters) {
        await tx.execute({
          sql: `INSERT INTO chapters (story_id, chapter_number, title, content)
                VALUES (?, ?, ?, ?)`,
          args: [
            storyId,
            chapterData.chapter_number,
            chapterData.title,
            chapterData.content
          ]
        });
      }
    }

    await tx.commit();
  } finally {
    tx.close();
  }
}

const currentFilePath = path.resolve(fileURLToPath(import.meta.url));
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';

if (currentFilePath === invokedPath) {
  const db = await createDatabase();
  try {
    await seedDatabase(db);
    console.log('Seed completed successfully');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}
