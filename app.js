const { Sequelize, DataTypes } = require('sequelize');

// Подключение к БД (например, SQLite для простоты)
const sequelize = new Sequelize('sqlite::memory:'); // или файл 'database.sqlite'

// ------------- Модель Player (дана из предыдущей работы) -------------
const Player = sequelize.define('Player', {
  nickname: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  experience: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  level: {
    type: DataTypes.INTEGER,
    defaultValue: 1
  }
});

// ------------- Задание №1: создание модели Item и связи -------------
const Item = sequelize.define('Item', {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  durability: {
    type: DataTypes.INTEGER,
    defaultValue: 100
  }
});

// Установка связей "один-ко-многим"
Player.hasMany(Item);   // У игрока много предметов
Item.belongsTo(Player); // Предмет принадлежит игроку

// ------------- Вспомогательная функция для вывода результатов -------------
async function printPlayerWithItems(nickname) {
  const player = await Player.findOne({
    where: { nickname },
    include: Item
  });
  if (!player) {
    console.log(`Игрок ${nickname} не найден`);
    return;
  }
  console.log(`Игрок: ${player.nickname} (опыт ${player.experience})`);
  if (player.Items && player.Items.length > 0) {
    console.log('Его вещи:');
    player.Items.forEach(item => {
      console.log(`- ${item.name} (прочность ${item.durability})`);
    });
  } else {
    console.log('Инвентарь пуст');
  }
}

// ------------- Главная функция выполнения всех заданий -------------
async function main() {
  try {
    await sequelize.sync({ force: true }); // пересоздаём таблицы для чистоты эксперимента

    // ----- Подготовка тестовых данных -----
    // Создаём игроков
    const tank = await Player.create({ nickname: 'Танк_2000', experience: 300, level: 3 });
    const mage = await Player.create({ nickname: 'Маг_3000', experience: 150, level: 2 });
    const archer = await Player.create({ nickname: 'Лучник_100', experience: 80, level: 2 });
    const noob = await Player.create({ nickname: 'Нуб_1', experience: 10, level: 1 });

    // Задание №1: создаём предмет "Волшебный меч" для игрока "Танк_2000"
    const tankPlayer = await Player.findOne({ where: { nickname: 'Танк_2000' } });
    await Item.create({
      name: 'Волшебный меч',
      durability: 100,
      PlayerId: tankPlayer.id // или playerId, если поле называется playerId
    });
    console.log('Задание №1 выполнено: предмет создан.\n');

    // Задание №2: жадная загрузка и вывод
    console.log('--- Задание №2 ---');
    await printPlayerWithItems('Танк_2000');
    console.log('');

    // Задание №3: боевая система (массовое обновление)
    console.log('--- Задание №3 ---');
    // Уменьшаем опыт на 20 у всех игроков с опытом > 100
    const [updatedCount] = await Player.update(
      { experience: Sequelize.literal('experience - 20') },
      { where: { experience: { [Sequelize.Op.gt]: 100 } } }
    );
    console.log(`Рейд завершён. Ослаблены игроки с опытом выше 100 (изменено записей: ${updatedCount})`);

    // Выводим всех игроков с опытом выше 80 для проверки
    const playersHighExp = await Player.findAll({
      where: { experience: { [Sequelize.Op.gt]: 80 } },
      order: [['experience', 'DESC']]
    });
    console.log('Игроки с опытом > 80 после рейда:');
    playersHighExp.forEach(p => {
      console.log(`- ${p.nickname}: опыт ${p.experience}`);
    });
    console.log('');

    // Задание №4: функция передачи предмета
    console.log('--- Задание №4 ---');
    async function transferItem(fromNickname, toNickname, itemName) {
      // Находим игроков
      const fromPlayer = await Player.findOne({ where: { nickname: fromNickname } });
      const toPlayer = await Player.findOne({ where: { nickname: toNickname } });
      if (!fromPlayer || !toPlayer) {
        console.log('Один из игроков не найден');
        return false;
      }
      // Обновляем предмет: меняем playerId (внешний ключ) у предмета с указанным именем и текущим владельцем
      const [updatedRows] = await Item.update(
        { PlayerId: toPlayer.id },
        { where: { name: itemName, PlayerId: fromPlayer.id } }
      );
      if (updatedRows === 0) {
        console.log(`Предмет "${itemName}" не найден у игрока ${fromNickname}`);
        return false;
      }
      console.log(`"${itemName}" передан от ${fromNickname} к ${toNickname}`);
      return true;
    }

    // Дополнительно создадим ещё один предмет для демонстрации передачи
    await Item.create({ name: 'Зелье лечения', durability: 50, PlayerId: tankPlayer.id });

    // Передаём "Волшебный меч" от Танк_2000 к Маг_3000
    await transferItem('Танк_2000', 'Маг_3000', 'Волшебный меч');
    // Передаём "Зелье лечения" от Танк_2000 к Лучник_100
    await transferItem('Танк_2000', 'Лучник_100', 'Зелье лечения');
    // Попробуем передать несуществующий предмет
    await transferItem('Танк_2000', 'Маг_3000', 'Несуществующий артефакт');

    // Проверим финальное состояние инвентаря у Маг_3000
    console.log('\n--- Проверка после передачи ---');
    await printPlayerWithItems('Маг_3000');

  } catch (error) {
    console.error('Ошибка:', error);
  } finally {
    await sequelize.close();
  }
}

main();