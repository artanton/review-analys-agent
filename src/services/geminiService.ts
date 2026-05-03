import { Type } from "@google/genai";
import { AnalysisResult, Recommended, ReviewerSegment, TrainingExample } from "../types";
import { getGeminiClient, MODEL_QUEUE } from "../lib/gemini/client";
import { SYSTEM_PROMPT, buildFewShotPrompt } from "../lib/gemini/prompts";

let currentModelIndex = 0;

function getCurrentModel(): string {
  return MODEL_QUEUE[currentModelIndex];
}

function rotateModel(): void {
  const oldModel = getCurrentModel();
  currentModelIndex = (currentModelIndex + 1) % MODEL_QUEUE.length;
  console.info(`Rotating model: ${oldModel} -> ${getCurrentModel()}`);
}

const DEFAULT_EXAMPLES: TrainingExample[] = [
  { id: "c8661aab-9624-5e20-b488-3649f67c7ca3", text: "Comfortable and professional These pants are made of a beautiful fabric that really brings out the richness of the deep color. they're also very comfortable, yet look formal enough to wear to the office. a great find!", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "5432161e-f872-55a3-b706-63729b863b7a", text: "Перехідна модель. Я купила цю сукню в чорному кольорі і думаю, що вона чудово підійде для перехідного сезону. Вона легка, але завдяки кольору та рукавам її можна носити, коли стає трохи прохолодніше. Вона трохи вільна, але це додає їй шарму.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "82c9b066-63da-517c-9c82-43d8f240c805", text: "Дуже задоволена! Я люблю цей бренд, і розмір 8 сів ідеально. Зазвичай я ношу розмір 8 у спідницях цього виробника, і ця не стала винятком. Колір і матеріал саме такі, як я очікувала. Рекомендую!", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "f64693ac-7170-5bc3-a7f4-1802c12092ed", text: "Збіглася! Це дуже мила сукня. Вона була ідеальною, поки я її не випрала. Проблеми, які виникли після першого прання (за інструкцією!), зробили її набагато коротшою. Тепер вона виглядає як туніка. Дуже шкода, бо вона була моєю улюбленою.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "09627a05-41f2-54d9-a605-4aea29367bd0", text: "Really wanted to like it, but... I really wanted to like this dress and was so disappointed when it arrived. the colors were much duller in person and the overall shape was just not flattering at all. i had to return it.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "892579c2-72c3-5ee3-8f07-4ce3b7b89c05", text: "Тьмяний колір, дивний крій. Не змогла її носити, навіть з поясом. Колір слонової кістки в реальності виглядає брудним, а виріз занадто глибокий. Зовсім не так, як на фото.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "3cd321f1-c0c0-5198-9a63-f99ea8567de5", text: "Very pretty, but . . . This blouse is very pretty, but the overlap in the front is a little \"strange\". it kind of gapes open when you move. i'll have to use a safety pin to keep it in place, but otherwise i like it.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "9ea75c68-87a5-5137-87be-e7794fe94a90", text: "Just not for me The fabric felt beautiful, and it felt great on, but once i looked in the mirror it just didn't do anything for my shape. maybe it would look better on someone taller.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "8c2d3a32-2c2d-5e89-8821-56d8b300282e", text: "Обожнюю цю футболку! Думаю, коли вона нова, вона велика, а потім збігається до потрібного розміру. Просто ідеальна для повсякденного носіння. Дуже м'яка тканина.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "dd25677a-88ad-546d-8b8f-5a6e971095ea", text: "Unique design Loved this blouse when i received it! the cut and style are very modern.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "34d531b6-e397-5853-9626-f3ff53b5a86f", text: "This dress is absolutely lovely. it's very comfortable for all-day wear.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "ef0def5e-f275-581e-94c9-7768ec588562", text: "Гарний светр, але... Він дуже короткий. Якщо у вас довгий тулуб, він вам не підійде.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "16da4fab-fcea-5064-a3ae-0b310d7190bc", text: "Unless you are twiggy, this is shape less. It hangs horribly and has no definition in the waist.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "de804a85-9f46-5c83-bfe1-102fcb7ce3d4", text: "I purchased the purple color. Cute socks, very comfy as well. good quality.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "e4fec8c6-a536-5eef-9e0a-31570bb3707f", text: "Дійсно зручні шкарпетки. Дуже м'які і чудово тримаються на нозі.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "8827e7d0-7954-5f3d-800c-04c49a11a852", text: "Cozy sweater in a boxy style. It's very warm, but the fit is a bit too wide and short.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "0a886358-9f8c-57eb-8cab-a680c52a3347", text: "Дуже мило. Простий топ на бретельках з гарним мереживом.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "7c8d85f4-3654-5516-a6cf-02429008d72e", text: "Чарівний як звичайний топ. Можна носити і як піжаму, і як звичайну майку під кардиган.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "560651da-7158-5fd5-bed1-87712e7a7c4f", text: "Classic and cute I am always searching for effortless items. this is perfect.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "6ee4c15f-f984-5dc8-9413-b2d840c5bac0", text: "Не дуже. Тканина відчувається як дешевий поліестер, хоча заявлено бавовну.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "f9a89174-33d2-5034-94ec-b9b4b6c51ece", text: "Чудово! Мені дуже подобається цей топ. Він виглядає так мило і красиво.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "bb932249-653f-57c9-83d1-8ae8e738ee7b", text: "I wish i could wear this sweater every day! it is extremely soft and cozy.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "403db106-44a1-5f8d-af83-35efcfec6514", text: "Літня накидка. Дуже тонка тканина, якраз для пляжу.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "83cd63eb-8fdb-5761-9bb3-e0a0fbee002c", text: "Занадто прозорі. Навіть з тілесною білизною все видно.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "3a028035-c8e9-5f7f-9a08-2c74e737114d", text: "Візерунок тканини перекошений. Геометричні лінії йдуть по діагоналі замість того, щоб бути рівними.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "c53909aa-c316-5e3b-a41f-ec8abd99e700", text: "I love the look of this jacket. it's incredibly soft but the zipper broke on the first day.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "47f2c262-42d4-57ba-b075-21ec37fb42ed", text: "Просто ніякий топ. Колір тьмяний, а тканина розтягнулася після першого ж примірювання.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "7a5a959b-dbe2-593e-b72b-5fa492a87137", text: "Поганий дизайн. Виглядає чудово, але його неможливо зняти самостійно, щоб сходити в туалет.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "73b4836b-65b8-59ec-b97e-f16dce2cb50a", text: "See through! The fabric is so thin it's basically gauze. Not wearable in public.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "a3257297-62ae-5d7b-8155-7ceab67cb31f", text: "Дивний крій. Плечі завеликі, а талія занадто вузька.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "c1412251-3881-5fbb-8c1c-d549ed6687ad", text: "Чудове пончо! Тканина м'яка і тепла, виглядає дуже стильно.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "c68c421b-968c-555b-9803-8d3b30527a09", text: "Super cute and super small. These are not true to size at all, at least two sizes off.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "0cd1bda4-abf9-5469-ae76-fc227ed01b1a", text: "Nice wardrobe staple The material is soft and the length is great.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "2bcb939f-8e0b-5c18-9928-fa7f84aeaf41", text: "Жахлива якість. Я люблю сукні Maeve і завжди носила їх довго, при цьому вони виглядали чудово. Ця сукня розповзлася по швах після першого ж вечора.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "33b44932-136e-5f52-8ffb-916f530ba879", text: "Less delicate in person I coveted this dress for so long, but this was a case of the photo giving me a different impression of the lace. It's much heavier and less refined in person.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "5406d973-9465-59c2-9d08-a759d45bb533", text: "Not sure I purchased this to wear on the same day. it did have a strong smell ! i tried airing but decided to return as i wasn't sure if it would ever go away.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "e783cc31-c3a5-57c9-84fe-60616ac44703", text: "Застрягла! Я була така схвильована, коли замовила це, я люблю зручний одяг, і це виглядало ідеально! Проте тканина дуже тонка і постійно чіпляється за все підряд.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "fff7be36-4cee-5eb0-bd2e-faf7a8bde10e", text: "Цей жилет набагато шовковистіший, ніж показують фотографії онлайн, що стало приємним сюрпризом. Крій дуже елегантний і підходить до багатьох речей.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "6a7e8471-4005-5e5a-973d-d0b9c917452c", text: "Not comfortable because of itchy tags 3 tags - one quite huge (about 2'' by 3'') - very itchy. so i had to cut them all off and now it's better but still annoying design.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "5c742bc1-f2de-5091-b8ed-4535e3112571", text: "Love this This is a great dress, i feel like it hides any imperfect spots including some armpit fat that can be an issue with some sleeveless dresses.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "d8b957c4-6262-5051-b0b8-78fd022bb234", text: "Epic I love this top. in fact, when i saw in the store, i was hoping that it would go on sale. i wore it with a pair of jeans and received so many compliments.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "4b3a9518-eb48-5318-84ca-e8da78437a28", text: "Незручна посадка для мене. Подобається, як ці штани виглядають на фотографіях, чудова якість, але стрілки на штанинах додають об'єму там, де він не потрібен.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "ef01047f-9a97-5c84-ba1d-d77f32be2571", text: "Perfect tunic!! Love, love this tunic. my size 4 fits perfectly with a little room, material is very high quality and it looks very expensive.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "afedd33a-cae1-5cf5-bc3b-a6c7ef713e88", text: "Занадто блискучий. Хоча цей топ має чудовий дизайн, виріз горловини та колір, металеві нитки зробили його занадто колючим для моєї шкіри.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "9d2bd40e-79d5-535c-baf3-cfa7782718de", text: "Ця сукня наживо виглядає миліше, ніж на фотографії. Мереживні деталі чудово виділяються на тлі її темного кольору. Моя нова улюблена річ!", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "721b2f36-3185-5f49-9c9a-2133c8c392ee", text: "Loved this dress when i tried it on in the store and thought it would be perfect for a casual wedding. however, after just one hour of wear, the fabric started pilling.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "57f87d03-2c50-5592-ab9a-8d11c7b58895", text: "Гарний колір. Купила це на розпродажі і вчора одягла на роботу з чорними вузькими штанами та леопардовими балетками. Отримала багато компліментів щодо кольору.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "d2704ad4-7b80-5548-b4dc-4fdf7916e0d9", text: "Nice staple t-shirt I purchased the pink top and really like it. it will be a \"go-to\". the material is soft and the v-neck is not too low.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "7ea34cb2-3b35-528b-b9be-f05f1ec60fe2", text: "Good summer top Fits nicely, casual and lightweight for the summer and i like the look of the crossover in the back. i might buy it in another color.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "5749c8ae-e857-570e-99d2-37ac675b71f3", text: "Really pretty, but runs at least a full size small.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "2f969795-47e6-5038-9e8a-ce4033223210", text: "Колір гарний, а матеріал такий, який можна знайти у шкільного драмгуртка з низьким бюджетом – дуже дешевий на дотик і блискучий не в хорошому сенсі.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "85c608fa-f096-5eb9-a815-2e39f453e2ac", text: "Too small and short for my age. Very pretty but too short for my age. looks well made and green dress is beautiful.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "ed6656b3-855b-5d68-abca-9ee030333356", text: "Don't do it I wish i had read the reviews prior to purchasing. this skirt looks amazing in photos and on the model but it is essentially a piece of felt with two seams.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "3c44a3aa-c931-5fa0-995e-bc5cc6f0af5e", text: "Practical and cute I purchased this shirt in blue and i like it. the fabric is more of a stretchy/jersey material and it fits true to size.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "f93a7e3b-b93a-5fe5-9bae-a94108c12e03", text: "Виглядає мило – але линяє! Ця куртка виглядала чарівно. Вона також була досить зручною. Однак вона линяє сильніше, ніж будь-що інше, що я коли-небудь купувала.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "f87f13d6-4d5c-524b-8fff-ab6c9e2d8065", text: "Adorable but not really a cardigan more a capelet I gave this 4 stars instead of five because the picture is a bit misleading as to the length.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "e440d827-ac08-5907-8ac6-50506b7549ef", text: "Cute pattern, but i don't live this shirt This shirt is cute, nice cut, but i don't love it. best as a layering piece because the fabric is quite scratchy.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "c01f82b9-29fe-5d19-8c6b-7a30f1ebc2c3", text: "Cute summer dress I purchased this dress in the blue version. its a lovely dress that would be perfect for a hot summer day as it's very lightweight.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "f5c51a43-505c-59e2-b66c-e2763f02553e", text: "Чудовий топ. Мені дуже подобається цей топ. Він чудово виглядає під чорним костюмом Tahari, який я ношу на роботу.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "a23ab20c-9001-5060-9d80-1a84dba77ca4", text: "Я дуже хочу полюлити цю сорочку, але не виходить. Пропорції, показані на моделі, не відповідають тому, як вона сидить на мені — вона набагато коротша.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "eb009bd6-c418-517c-9418-33bc8fb95cff", text: "Просто нормально. Я хотіла полюбити цю сукню, оскільки вона здавалася ідеальною для весни та літа, але вона просто висить на мені без жодної форми.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "e14a6c6f-c09e-522b-a06f-62deb19da255", text: "Купуйте цю сукню негайно! Просто кажучи, ця сукня змусить вас відчути себе Джоан з \"Божевільних\" (у кращому сенсі). Дуже комплементарна для фігури.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "d1e0dc9c-6344-5447-a1cd-cf94ef1066b8", text: "Дівчачий бюстгальтер. Зазвичай я ношу 32A. Врешті-решт я взяла 34B, ґрунтуючись на пораді продавця-консультанта. Він дуже зручний, але чашки трохи замалі.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "651cfddb-d560-5917-8661-381b10e7c466", text: "Ok I was not a fan. cute design but the sweater was not soft it felt thick like a weird blanket. the style was just too boxy for my frame.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "64cace88-ca29-5c25-914b-768286366f81", text: "Райські птахи! Мені дуже подобається цей купальник! Візерунок просто чудовий. На жаль, мені доведеться його повернути, бо він абсолютно не тримає груди.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "33894bfc-2804-588c-a168-a92a99c1e1da", text: "Great yarn texture and colors, look closely though I did not realize that this knitted vest had an open weave that would require a tank top underneath.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "95378faa-1c71-58f5-b121-0c27f63c92ea", text: "Meh This tunic is way over priced for the style and quality. it fit comfortably (runs a size larger) but nothing special about it at all.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "f1c867b3-70e9-5d08-82fc-0c7d2e28e6f0", text: "The top red is more like orange. was disappointed and returned it", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "d673ef3e-1aee-5d1e-bcb6-a3613bc3ba0c", text: "Просто нормально. Ці джинси добре сидять на моїй фігурі \"пісочний годинник\", і якість тканини та комфорт хороші, але мені не подобається колір.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "ee4888ce-5244-549e-8125-f4fc59fc3035", text: "Gorgeous colors, beautiful design I loved the fit and design so much that i splurged and purchased a second one in another color. fits beautifully.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "ebb9bdb8-1bb7-5e12-b72e-fee65d8ff92b", text: "Pretty, but totally uncomfortable! I'm 5'8 - 38\"?30\"?38\" - i bought these leggings in a size large (usually a medium) and they are still way too tight.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "15d9c8a6-4aea-5a85-8327-5ba1a83a852a", text: "Не вартує своєї ціни. Я купила цю сорочку в магазині, бо вона була на розпродажі! Я була в захваті від кольору, але після першого прання вона просто втратила форму.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "49920838-cba5-51dd-9f89-818bfaa04550", text: "Not the same! I usually buy a pair of these kind of pants every year from this brand. they are light and perfectly cut. unfortunately, this year the cut is different.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "2cd86260-93f6-53c1-b8a5-0047bc693609", text: "Не дуже функціональний. Цей жилет не має ґудзика, тому я думала, що зможу пришити свій. Але коли він прийшов, виявилося, що запах занадто великий для цього.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "0c44ea86-8568-5a58-8bf7-fb61fe37f5f0", text: "Cute tee This one totally worked for me. love the color, length, and style.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "a789603b-d7bb-5efb-ae6c-4e3e06e297db", text: "Сорочка-сукня з квітковою перфорацією. Я залишаю цю сукню, але вона одразу відправляється в хімчистку, бо матеріал такий делікатний, що боїшся навіть дихати на нього.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "9b2aeb89-5619-5395-8961-d3b8ac74b837", text: "Чому Floreat? Така ідеальна, але така неправильна! Приміряла цю красуню з високою талією, широкими штанинами. Вона сидить на талії чудово, колір неймовірний, але посадка в паху просто жахлива.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "946347c4-64a7-506c-b6eb-88eeaf4db758", text: "Візерунок чудовий, посадка – ні. Я замовила червоний мотив онлайн у своєму поточному розмірі 10. Тканина дуже тонка, що добре для літа, але вона занадто сильно підкреслює фігуру.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "1bf56746-4dbf-56bf-b113-f207d5f80d91", text: "Very delicate Cute top but started disintegrating after two washes. the delicate cutouts in the top are prone to tearing and the fabric is just too thin to last.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "9dff6343-f4e6-5ae2-af65-87c3b124b492", text: "If only I was really happy when i saw this romper online and ordered it right away. unfortunately because of my long torso it was much too short. the fabric and pattern were lovely though.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "7352371b-c97b-51e6-b58c-2e6821874dcd", text: "What a controversial piece I have to say being a silk lover, decision was hard to make. the quality is exceptional but the print is so bold that it can be a bit overwhelming.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "afba8bdd-4a9b-5766-81ee-d9d779d7cb9a", text: "Затишний / елегантний, але погана якість пошиття. Перш за все, я люблю кашемір, тому за замовчуванням люблю цей светр. Проте шви на рукавах почали розпускатися вже через тиждень.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "0d7479a8-537f-530a-a0b5-64ce16732e97", text: "Я думала, що ця сукня буде милим пляжним накидкою, тому була в захваті від замовлення, але дуже розчарувалася. Вона абсолютно безформна і виглядає як мішок.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "38bbfbf5-cadf-5a2f-983a-2f8f445f6f17", text: "Тканина має блиск. Ці штани відповідають розміру і мають таку ж довжину, як на фото (для мого зросту 165 см). Проте вони мають дешевий синтетичний блиск.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "2f7b4f55-dba1-5a93-94fc-a4253d46ee54", text: "Luv this dress! I saw this dress in the window at the roc center nyc store and knew i had to have it. its very flattering and the colors are so bright and summery.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "97871d96-4c1f-5145-8cf6-60ab99e0cd2c", text: "Boxy, navy color looks darker than pictured I tried this sweater on in the store. i love the design but it is definitely a boxy fit. also the navy is so dark it looks black.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "1fec8aa4-6ae2-5792-8653-dd0645b74c3a", text: "Too big I order the blue and orange endora wing dress in an xxs and it was still very large. i know it's a swing style but this was just too much fabric for my frame.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "d7a12c22-2982-5b85-a04f-fdf6ae44675a", text: "Сірий колір не відповідає зображенню на сайті. Я хотіла полюбити цей топ, але коли я його отримала, виявилося, що сірий більше схожий на колір вівсянки.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "52453e2b-3f67-5cff-a046-7a7b719dd807", text: "The kimono is as pictured. the colors are true to what is shown on line, though the description indicated it was grey. it is definitely more of a mint green.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "b25c0fc1-5774-5f24-9244-358fc5ab9910", text: "Cute tunic This tunic is very nice. flattering, good design, worn in winter and spring, and fits well without being too tight in the midsection.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "7bfe50b9-fd17-530e-b6f5-95fedc704ea1", text: "Love I tried these on at my local retailer, and was like, no way am i spending almost $300 on a pair of pants. then i put them on. they are the most comfortable pants ever.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "e21fe3f4-f6f7-5fe2-a5c2-92aba8333356", text: "Подобаються цікаві візерунки та трохи вільний крій. Ідеально підходить для розслабленого дня з майкою та сандалями.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "e0025f57-c72e-5add-bdac-55f9f8630efd", text: "Not in love with the color Ordered this online and thought it was more of a red than the true orange color it is. just not what i was expecting at all.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "219e33e1-55c5-59e5-b9da-ab129892397a", text: "Beautiful dress but too dark I was very excited about receiving this dress. unfortunately i was a little disappointed with the colors as they are much darker than the photo.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "b8b660b5-2c7b-5e5f-b744-2bb02b9eb1f4", text: "Pretty and comfy This fit nicely and i loved the asymmetrical flower design. it is somewhat sheer/see-through so a slip or camisole underneath is a must.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "33c6e446-f461-5321-8593-9efa2101221d", text: "Мило виглядає на моделі, занадто тісно в реальності. Мені сподобався крій та стиль цієї сорочки, тому я її замовила, але вона занадто вузька в плечах.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "b4a2a290-def3-592e-91fe-d6f4ec8fb077", text: "Misleading product photos This was the dress i was most excited about in the new arrivals, but sadly it is being returned. the color is nothing like the vibrant photos.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "b43139e2-1934-56fe-9bcf-aa4432272332", text: "Не вартує своєї ціни. На фотографії виглядає набагато елегантніше. В реальному житті ця сорочка більша за розміром і тканина здається дешевою.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "240043b0-d695-578a-bad2-a840d55d52e6", text: "Sleeves are inaccurate I originally bought this dress in the store. however, it ended being a size too big so i ordered a smaller size online. the sleeves on the online one are shorter.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "6bb2cfb1-ee54-5393-a240-e9b33e0b0c11", text: "Гарно, але не впевнена. Мені подобається, наскільки унікальний цей жилет. Я все ще намагаюся зрозуміти, з чим його найкраще поєднувати.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "f1caf573-a8af-5d7d-a959-c78316a22203", text: "Stripes of summer This was an unexpected surprise. i love the material of this short sleeved (almost cap sleeve) sweater. it's lightweight and perfect for work.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "7ad96b50-3aa1-57e7-8ffd-5be9dcfb68fb", text: "Disapppointed Was excited about this sweater but it really didn't wow me when i put it on. the v-neck is too high and the length is awkwardly short.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "79877ee4-aa01-5739-8290-9f809f0fd6c2", text: "Чудовий колір! З нетерпінням чекаю, щоб одягнути це на пляжну відпустку!", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "49ab4a93-2331-59a3-85db-e6b486a4aeac", text: "Веселий топ... гарний колір... рожево-лавандовий. Я замовила цю красуню до того, як прочитала будь-які відгуки, і я рада, що зробила це. Вона ідеальна.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "40289245-f4f2-5a74-8b7f-2084288f50c3", text: "Statement sleeves leave me timeless and trendy So the other review complained that there are slits on the inside of the sleeves. i think that is what makes the design!", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "4822cdce-e527-563c-a874-6de301a0c20f", text: "Веселий та кокетливий Відгуг: Це чудовий повсякденний топ для весни! Мені сподобалися обтягнуті ґудзики та легкий матеріал.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "4577f5aa-79cc-5646-9a8d-74461d68c0cb", text: "Продавець, зробіть цю сукню в інших кольорах, візерунках. Ця сукня чудова! Подобається все, крім кольору, який виявився більш жовтим, ніж кремовим.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "016d297a-c8c7-5d7b-8d1c-faa82c870268", text: "Мило. Мені подобається ця сукня. Дуже гарна, легка для повсякденного носіння. Верхня частина має підтримуючу вставку.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "bdc2f104-cb72-5651-8091-3e521f00d5c4", text: "Beautiful fabric Love the pleating on this top. looks great with my white jeans. it's lightweight and comfortable for summer.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "1f0a1582-c501-51fe-9e84-407e47468f43", text: "Useful top I love this, despite the split sleeves. the day it arrived i paired it with a black bouclé midi skirt and pearls. it looked fantastic.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "2b091140-fc1c-5d04-a124-d23292a8ff12", text: "Просто, але незвично. Я купила цю сукню кремового кольору. Вона була розпродана онлайн у більшості розмірів, але я знайшла свій в магазині.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "7a3dc736-a05d-5580-a0a9-7c247bf1d075", text: "Чарівно. Дуже мило, дуже пасує. Баска досить тонка і дійсно добре виглядає, спадаючи саме там, де потрібно.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "c2d6801e-f512-5aeb-835a-bca0d4fb6b2a", text: "Long on sleeves, short in the torso. and - snails. Well, it's the snails that really make this cardigan. unfortunately the sleeves are way too long for me.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "35a021a2-2bab-581a-85a5-03198adf2ca6", text: "Дуже гарний топ. Це гарний топ, однак мій топ не відповідав тому, що на фото, це так дивно, смужки зовсім в іншому місці.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "b6a5686c-fd9c-52ad-bde9-9de07dfad5bf", text: "Runs small I am so in love with this skirt, but unfortunately it runs at least one size small...since i got it on sale, i can't exchange it.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "f223b5b7-c7e5-52c5-a65a-28758e2e0650", text: "Dry clean only for casual top. no way! This is the 2nd time i've purchased a dolan top and returned it because of the dry clean only tag.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "2c985ef8-883d-5887-8a5b-925934f0391a", text: "Very cute dress! 5'4, 120 lbs - xs regular was too long, xs petite was perfect length!", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "7a180369-794a-5c16-9f0a-f60e58d95caf", text: "This is a must-buy! This one is a must-buy. i have 3 of the longer sleeve version (the tegan dress) and am so glad to have a short sleeve version for summer.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "2eb2ba87-0ff1-5f5c-98b6-5600bec1f51f", text: "I was so excited to receive this dress. i got a petite 4 as i am 5'2\". it was very hard to zip up because the material is quite thick and not stretchy at all.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "1d06757e-7b0b-5e2c-9427-c185b995935a", text: "Very snug I tried this on in the store in a size 4, and it was too tight. i'd need a 6 or possibly an 8 if i want to wear anything under it.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "cd2de8e4-a3a6-5001-9dcb-880d9b65b83c", text: "Ідеальний купальник. Цей купальник дивовижний! Мій зріст 163 см, вага близько 61 кг, і я замовила розмір medium. Він ідеально сидить і дуже зручний.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "f1597092-e91d-51c1-a63d-488bb61b88de", text: "Не відповідає зображенню. Ця сукня не пасує. Нижня сукня дуже маленька і коротка, а верхня сукня величезна і довга.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "05bb9f17-24a3-5f72-8f5c-989f3f0e9f57", text: "Ідеальна ошатна футболка. Це ідеальна маленька сорочка, коли ви хочете чогось більшого, ніж звичайна бавовняна футболка. Тканина м'яка і виглядає дорожче.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "990769da-da5f-58f2-b39a-35b944993cbf", text: "I really like the look of this dress, but i ended up returning it because it was too short. the shoulders also kept slipping down.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "8470abe4-3f6c-52a8-bd17-9abb0e40fc19", text: "Задовільно. Я купила цю сорочку з наміром використовувати її як топ для годування. З цією метою я замовила на розмір більше.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "63b0e02a-d7aa-5983-b4ba-d248bf4b262d", text: "Soft but thin This sweater is beautiful, but is definitely more for looks than warmth. it's very soft but has no weight to it at all.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "0fa4df1c-896e-5e6f-bfd3-6774b19fe8f3", text: "Дешевий матеріал – погано зроблено. Не купуйте цю сукню за повну ціну. Дизайн виглядає чудово, але після першого прання тканина розтягнулася.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "1a12d530-baf6-59de-b49f-fcb41066ec16", text: "So glad it came back! I bought this when it first came back a number of years ago and loved it because it's so unique. unfortunately the new version is much thinner.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "c1921bd9-5f65-5737-a37a-55ffaeceab82", text: "Parisienne chic Bought this dress for a friend's wedding. i have since worn it to two others and the compliments never stop. very comfortable and elegant.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "6e7c2516-dc19-5a12-b1a7-41d670c35ba2", text: "Swing dress This dress is made well and fit nice. i am 64\" and 135 lbs. i really wanted it keep it but the color was just too drab for me.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "95c1f534-4080-59ea-a3a0-9f3611fe68fe", text: "Just ok Looks better online than in person. material makes it look a little puffy", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "49b2543c-cd93-5789-9cd2-5177fb78ed4a", text: "Very plain on the front This sweater looks soft and flowy on the model, but in the store it is rather plain and feels a bit scratchy on the skin.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "f9aca90e-deb0-51e1-ae1d-b652f9667f64", text: "Абсолютно чудова!!! Ця сукня – одна з найкрасивіших, які я бачила. Купила для доньки... ніби ви зробили її спеціально для неї. Тканина неймовірна.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "ee607aec-9b7f-5531-afd1-8329ebb86f4e", text: "Ordered this jacket on line. it is picture perfect. does run a little big. thought i would take a small, but returned it for an xs.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "49150da0-7afc-5f7d-9c7b-c56627890634", text: "Онлайн виглядає краще. Я отримала цю спідницю сьогодні і була дуже розчарована. Не знаю, чого я очікувала, але в реальності вона виглядає дуже дешево.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "9e5c0e78-168a-5052-8280-17018b2ef89b", text: "Я просто обожнюю м'яку тканину та затишний комір-хомут. Однак у моєму екземплярі була не тільки велика діра під рукавом, але й пляма на спині.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "9121284b-da07-59a7-b1e4-f6f407989b62", text: "Дуже зручна сукня. Якість і матеріал цієї сукні дуже гарні! Вона відповідає розміру і дуже красива.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "703a70ef-559d-5400-9a16-832e777d3ba2", text: "Повертаю це назад. На фотографіях онлайн він виглядає як зручний, вільний, легкий кардиган для ранньої осені. Насправді він занадто важкий.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "ca828f20-1d96-5464-8635-f82df74a42d9", text: "Назва: Звичайний за таку ціну Я була така схвильована, замовляючи цей светр, але була дуже розчарована, коли він прийшов. Колір дуже тьмяний.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "07320fa1-05c5-57dc-8523-bfada13d1ce2", text: "Я вагітна і думала, що це буде чудовий бюстгальтер для сну. Він м'який і сидить нормально, але не має зовсім ніякої підтримки.", recommended: 0, reviewer_segment: "overall_wearability_and_value" },
  { id: "bd1d5754-a1aa-569d-b8c5-9e67414c9419", text: "Обожнюю! Я вважаю цей топ чудовим. Він відкриває декольте. Крім того, він дуже романтичний. Не можу дочекатися, щоб його вдягнути.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "bc6266cc-2459-5041-b91d-ac5f16b275e3", text: "Мені сподобався дизайн тканини. Сама тканина трохи дивна на дотик. Сподіваюся, з часом вона стане м'якшою після прання.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "e293ec4e-10a7-53a2-84e6-68154285a8fc", text: "Чарівно. Я купила цю сорочку для своєї 16-річної доньки. Вона виглядала на ній чарівно! Їй сподобався сучасний принт.", recommended: 1, reviewer_segment: "style_and_appearance" },
  { id: "67fc0bbf-3462-5f05-bcd7-09a111f667f9", text: "Pretty, not flattering I'm 5'8\" and 130 and this made me look huge. it was a small but too billowy. the color was the only good thing about it.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "a6fa469a-c742-5a36-bae5-bc8acc334e2a", text: "Relaxing versatile top Love this casual and soft flowing top. its a nice loose fit. slightly big, however the tie at the neck helps.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "4e5ea363-3033-59a4-b3af-495d8083089d", text: "Чудова ідея, але... Щоразу, коли я була в магазині, ця сукня привертала мою увагу. Ніколи не було розміру. Замовила онлайн, і вона виявилася затісною.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "0a379564-6dea-52dd-9422-a9feb9a79e74", text: "Lovely piece, very pricey I am still on the fence with this one. i got it sort of as an impulse buy and while i like it, i'm not sure if it's worth the price.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "b57724ff-3f47-5aa7-b26e-b9cfdb54cdd8", text: "Boxy This top is too boxy and has too much going on. it should have no buttons or different ones.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "dfbe894f-49d0-5613-a91e-3e485eb66d46", text: "Vanity sizing Loved the idea of this top--but it just won't work for me. it's really big. i'm 5'3\" and ordered a size 2 and it was swimming on me.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "9da78176-6171-5554-863b-233e0fb8c1bd", text: "Рекомендую з застереженнями. Цей комбінезон має всі ті якості, про які говорили інші рецензенти: приємна тканина, але занадто довгі штанини.", recommended: 1, reviewer_segment: "overall_wearability_and_value" },
  { id: "66929ac6-e3e2-5cf0-82fa-200009cf57b7", text: "Looks better online I ordered this top in red based on one of the reviews. it is more like marroon. it is also a bit shorter than i expected.", recommended: 0, reviewer_segment: "style_and_appearance" },
  { id: "d32a95b9-63f9-5dd1-a259-23d777cf7cc8", text: "Колючий і безформний. Для мене це виглядало краще на картинці. Насправді виріб виявився більш кричущим і зробленим з неякісної вовни.", recommended: 0, reviewer_segment: "material_and_quality" },
  { id: "66ab47e8-dcb4-593d-abc3-6627c28be8e8", text: "Дивний крій, гарна ідея. Я купила це в розмірі XL, і воно виявилося малуватим по талії та нижньому краю. Не відповідає розмірній сітці.", recommended: 0, reviewer_segment: "fit_and_sizing" },
  { id: "0ce4e22a-58c7-56ea-9032-5286c2c81eff", text: "So flipping soft and pretty! This is really cute - it has a boxy look and bell-like sleeves. the knit is very soft and not itchy at all.", recommended: 1, reviewer_segment: "fit_and_sizing" },
  { id: "46df3f70-ec8a-5a9b-a081-c5ff63151a41", text: "High quality, soft, thick fabric that drapes well, keeps you warm, and figure flattering. i'm 5'4 and 125 lbs and the size 2 fits great.", recommended: 1, reviewer_segment: "material_and_quality" },
  { id: "ab692190-c8c4-5dd8-b0a5-21ecc23dce9a", text: "Щось трохи інше для футболки. Гарна сорочка, яка трохи відрізняється від типової. Кокетливі рукави, але досить довга, щоб заправити її.", recommended: 1, reviewer_segment: "style_and_appearance" }
];

/**
 * Safely extracts JSON from a string that might contain markdown or extra text.
 */
function extractJson(text: string): string {
  // 1. Try to extract from markdown blocks first (common model behavior)
  const markdownMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (markdownMatch && markdownMatch[1]) {
    return markdownMatch[1].trim();
  }

  // 2. Fallback: Find the outermost brackets/braces
  const firstBracket = text.indexOf('[');
  const firstBrace = text.indexOf('{');
  
  let start = -1;
  let end = -1;
  
  if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
    start = firstBracket;
    end = text.lastIndexOf(']');
  } else if (firstBrace !== -1) {
    start = firstBrace;
    end = text.lastIndexOf('}');
  }

  if (start !== -1 && end !== -1 && end > start) {
    return text.substring(start, end + 1).trim();
  }

  return text.trim();
}

/**
 * Helper for exponential backoff, retries, and model rotation.
 * If a model hits a hard limit (429, 500, 503), we try the next one in the queue.
 */
async function withModelRotation<T>(
  operation: (modelId: string) => Promise<T>,
  maxRetriesPerModel: number = 2
): Promise<T> {
  const startIdx = currentModelIndex;
  
  // Outer loop: iterate through available models starting from current
  for (let m = 0; m < MODEL_QUEUE.length; m++) {
    const modelId = getCurrentModel();
    
    // Inner loop: retry logic for the specific model
    for (let r = 0; r <= maxRetriesPerModel; r++) {
      try {
        return await operation(modelId);
      } catch (error: any) {
        const errorMsg = error?.message || String(error);
        const isQuotaError = errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED');
        const isServerError = errorMsg.includes('500') || errorMsg.includes('503') || errorMsg.includes('INTERNAL') || errorMsg.includes('UNAVAILABLE');
        const isNotFoundError = errorMsg.includes('404') || errorMsg.includes('NOT_FOUND');

        // If it's a model-specific failure that won't recover soon or is 404, switch model immediately
        if (isQuotaError || isServerError || isNotFoundError) {
          console.warn(`Model ${modelId} failed (${errorMsg}). Switching...`);
          rotateModel();
          break; // Exit retry loop for this model, outer loop picks next
        }

        // For other errors, simple delay and retry same model
        if (r < maxRetriesPerModel) {
          const delay = 1000 * Math.pow(2, r);
          console.warn(`Retry ${r + 1} for ${modelId} in ${delay}ms...`);
          await new Promise(res => setTimeout(res, delay));
        } else {
          // Exhausted retries for this model, rotate
          rotateModel();
          break;
        }
      }
    }
    
    // If we've circled back to the starting model, we've exhausted all options
    if (currentModelIndex === startIdx && m > 0) {
      throw new Error("All models in the queue have been exhausted or failed.");
    }
  }
  
  throw new Error("Failed to complete operation after trying all models.");
}

/**
 * Analyzes a review using few-shot learning and Gemini.
 * Implements a fallback chain to handle model errors or rate limits.
 */
export async function analyzeReviewWithFallback(
  id: string,
  text: string,
  examples: TrainingExample[] = []
): Promise<AnalysisResult> {
  const ai = getGeminiClient();
  const finalExamples = examples.length > 0 ? examples : DEFAULT_EXAMPLES;
  const fewShotContext = buildFewShotPrompt(finalExamples);
  const fullSystemInstruction = `${SYSTEM_PROMPT}

# FEW-SHOT EXAMPLES (CONTEXT)
${fewShotContext}

# STRICT OUTPUT REQUIREMENT
Return ONLY a valid JSON object:
{"recommended": 0_or_1, "reviewer_segment": "segment_name"}`;

  try {
    return await withModelRotation(async (modelId) => {
      console.log(`Analyzing with: ${modelId}`);
      const response = await ai.models.generateContent({
        model: modelId,
        contents: [{ role: "user", parts: [{ text: `Analyze this: "${text}"` }] }],
        config: {
          systemInstruction: fullSystemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommended: { type: Type.INTEGER },
              reviewer_segment: {
                type: Type.STRING,
                enum: [
                  "fit_and_sizing",
                  "material_and_quality",
                  "style_and_appearance",
                  "overall_wearability_and_value"
                ]
              }
            },
            required: ["recommended", "reviewer_segment"]
          }
        }
      });

      if (!response.text) throw new Error("Empty response");
      const parsed = JSON.parse(extractJson(response.text));
      
      return {
        id,
        recommended: (parsed.recommended === 1 ? 1 : 0) as Recommended,
        reviewer_segment: (parsed.reviewer_segment || "overall_wearability_and_value") as ReviewerSegment
      };
    });
  } catch (error: any) {
    console.error(`Analysis failed for ${id}:`, error?.message);
    return { id, recommended: 1, reviewer_segment: "overall_wearability_and_value" };
  }
}

/**
 * Analyzes multiple reviews in a single prompt to save tokens (one-time upload of examples).
 */
export async function analyzeReviewsBatch(
  reviews: { id: string; text: string }[],
  examples: TrainingExample[] = []
): Promise<AnalysisResult[]> {
  if (reviews.length === 0) return [];
  
  const ai = getGeminiClient();
  const finalExamples = examples.length > 0 ? examples : DEFAULT_EXAMPLES;
  const fewShotContext = buildFewShotPrompt(finalExamples);
  const fullSystemInstruction = `${SYSTEM_PROMPT}

# FEW-SHOT EXAMPLES (CONTEXT)
${fewShotContext}

# BATCH INSTRUCTIONS
Process the array of reviews provided. Return a JSON array of objects.
Include "id" from input.
Schema: [{"id": string, "recommended": 0|1, "reviewer_segment": string}]`;

  try {
    return await withModelRotation(async (modelId) => {
      console.log(`Batching ${reviews.length} reviews with: ${modelId}`);
      const inputPayload = reviews.map(r => ({ id: r.id, text: r.text }));

      const response = await ai.models.generateContent({
        model: modelId,
        contents: [{ role: "user", parts: [{ text: JSON.stringify(inputPayload) }] }],
        config: {
          systemInstruction: fullSystemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                recommended: { type: Type.INTEGER },
                reviewer_segment: {
                  type: Type.STRING,
                  enum: [
                    "fit_and_sizing",
                    "material_and_quality",
                    "style_and_appearance",
                    "overall_wearability_and_value"
                  ]
                }
              },
              required: ["id", "recommended", "reviewer_segment"]
            }
          }
        }
      });

      if (!response.text) throw new Error("Empty batch response");
      const results = JSON.parse(extractJson(response.text)) as any[];
      
      return results.map(r => ({
        id: r.id,
        recommended: (r.recommended === 1 ? 1 : 0) as Recommended,
        reviewer_segment: (r.reviewer_segment || "overall_wearability_and_value") as ReviewerSegment
      }));
    });
  } catch (error: any) {
    console.error("Batch critical fail, cooling down then trying individual sync:", error?.message);
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const individualResults: AnalysisResult[] = [];
    for (const review of reviews) {
      individualResults.push(await analyzeReviewWithFallback(review.id, review.text, examples));
    }
    return individualResults;
  }
}


