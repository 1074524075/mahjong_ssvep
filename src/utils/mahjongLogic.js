// src/utils/mahjongLogic.js

// 定义所有麻将牌: m=万, p=筒, s=索, z=字(1-4东南西北, 5-7白发中)
export const ALL_TILES = [
    ...['1m','2m','3m','4m','5m','6m','7m','8m','9m'],
    ...['1p','2p','3p','4p','5p','6p','7p','8p','9p'],
    ...['1s','2s','3s','4s','5s','6s','7s','8s','9s'],
    ...['1z','2z','3z','4z','5z','6z','7z']
  ];
  
  // 生成并洗牌
  export const createDeck = () => {
    let deck = [];
    // 每种牌4张
    ALL_TILES.forEach(tile => {
      for (let i = 0; i < 4; i++) deck.push(tile);
    });
    // Fisher-Yates 洗牌
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  };
  
  // 简单的理牌排序 (万 -> 筒 -> 索 -> 字)
  export const sortHand = (hand) => {
    const order = "mpsz";
    return [...hand].sort((a, b) => {
      const suitA = a[1];
      const suitB = b[1];
      if (suitA !== suitB) return order.indexOf(suitA) - order.indexOf(suitB);
      return a[0] - b[0];
    });
  };
  
  // --- 胡牌算法核心 (回溯法) ---
  // 检查是否满足 4个面子(顺子/刻子) + 1个雀头
  const checkStandardWin = (tiles) => {
    if (tiles.length === 0) return true;
  
    // 1. 尝试找雀头 (只在第一次调用或剩余2张时)
    if (tiles.length % 3 === 2) {
      for (let i = 0; i < tiles.length - 1; i++) {
        if (tiles[i] === tiles[i+1]) {
          const remaining = [...tiles];
          remaining.splice(i, 2); // 移除雀头
          if (checkStandardWin(remaining)) return true;
        }
      }
    }
  
    // 2. 尝试找刻子 (AAA)
    if (tiles.length >= 3) {
      if (tiles[0] === tiles[1] && tiles[0] === tiles[2]) {
        const remaining = [...tiles];
        remaining.splice(0, 3);
        if (checkStandardWin(remaining)) return true;
      }
    }
  
    // 3. 尝试找顺子 (ABC) - 只有万筒索有顺子
    if (tiles.length >= 3 && tiles[0][1] !== 'z') {
      const first = parseInt(tiles[0][0]);
      const suit = tiles[0][1];
      const secondTile = (first + 1) + suit;
      const thirdTile = (first + 2) + suit;
      
      const idx2 = tiles.indexOf(secondTile);
      const idx3 = tiles.indexOf(thirdTile);
  
      if (idx2 !== -1 && idx3 !== -1) {
        const remaining = [...tiles];
        // 注意：splice会改变索引，所以要先删后面的
        // 为了安全，我们用filter或者构建新数组，这里用简单的移除逻辑
        remaining.splice(idx3, 1);
        remaining.splice(idx2, 1);
        remaining.splice(0, 1);
        if (checkStandardWin(remaining)) return true;
      }
    }
  
    return false;
  };
  
  // 检查七对子
  const checkSevenPairs = (hand) => {
    if (hand.length !== 14) return false;
    const unique = new Set(hand);
    if (unique.size !== 7) return false; // 必须是7种不同的牌
    // 检查每种牌是否正好2张 (略简化的判断，配合sort使用通常足够)
    for (let i = 0; i < 14; i+=2) {
      if (hand[i] !== hand[i+1]) return false;
    }
    return true;
  };
  
  // 主胡牌判定函数（只检查牌型，不检查役）
  export const canWin = (hand) => {
    const sortedHand = sortHand(hand);
    // 1. 国士无双检查（十三幺）
    if (isKokushi(sortedHand)) return true;
    // 2. 九莲宝灯检查（虽然符合标准形，但作为特殊役满单独检查）
    if (isChuuren(sortedHand)) return true;
    // 3. 七对子检查
    if (checkSevenPairs(sortedHand)) return true;
    // 4. 标准形检查
    return checkStandardWin(sortedHand);
  };
  
  // 检查是否听牌（13张手牌时，检查能否和牌；14张手牌时，检查移除任意一张后是否听牌）
  export const isTenpai = (hand) => {
    if (hand.length === 13) {
      // 13张手牌：尝试添加每一张可能的牌，看是否能和牌
      const allTiles = ALL_TILES;
      for (const tile of allTiles) {
        const testHand = [...hand, tile];
        if (canWin(testHand)) {
          return true;
        }
      }
      return false;
    } else if (hand.length === 14) {
      // 14张手牌：尝试移除每一张牌，检查剩余的13张是否听牌
      // 优化：使用Set去重，避免重复计算相同的13张手牌
      const seenHands = new Set();
      for (let i = 0; i < hand.length; i++) {
        const testHand = hand.filter((_, idx) => idx !== i);
        const handKey = sortHand(testHand).join(',');
        
        // 如果已经检查过这个13张手牌组合，跳过
        if (seenHands.has(handKey)) {
          continue;
        }
        seenHands.add(handKey);
        
        // 检查移除一张后的13张手牌是否听牌
        const allTiles = ALL_TILES;
        for (const tile of allTiles) {
          const winHand = [...testHand, tile];
          if (canWin(winHand)) {
            return true;
          }
        }
      }
      return false;
    }
    return false;
  };
  
  // 检查是否门前清（没有吃碰杠）
  export const isMenzen = (kongs = []) => {
    // 在这个单人游戏中，如果有杠就不是门前清
    // 实际上门前清还要求没有吃碰，但单人游戏没有吃碰
    return kongs.length === 0;
  };
  
  // 检查是否有役（用于判断是否可以和牌）
  export const hasYaku = (hand, kongs = [], isRiichi = false, isIppatsu = false) => {
    const yakuResult = detectYaku(hand, kongs, isRiichi, isIppatsu);
    return yakuResult.fan > 0 || yakuResult.isYakuman;
  };

  // 检查是否可以暗杠（手中有4张相同的牌）
  export const canKong = (hand) => {
    if (hand.length !== 14) return false; // 只有14张牌时才能杠
    
    const tileCount = {};
    hand.forEach(tile => {
      tileCount[tile] = (tileCount[tile] || 0) + 1;
    });
    
    // 检查是否有任何牌有4张
    return Object.values(tileCount).some(count => count === 4);
  };

  // 获取可以杠的牌（返回第一组可以杠的牌）
  export const getKongTile = (hand) => {
    if (hand.length !== 14) return null;
    
    const tileCount = {};
    hand.forEach(tile => {
      tileCount[tile] = (tileCount[tile] || 0) + 1;
    });
    
    // 找到第一组有4张的牌
    for (const [tile, count] of Object.entries(tileCount)) {
      if (count === 4) return tile;
    }
    
    return null;
  };
  
  // 分析手牌结构，返回刻子、顺子、雀头等信息
  const analyzeHand = (hand) => {
    const sortedHand = sortHand(hand);
    const result = {
      pairs: [],      // 雀头
      triplets: [],  // 刻子
      sequences: [], // 顺子
      quads: []      // 杠子（如果有）
    };
    
    // 统计每种牌的数量
    const tileCount = {};
    sortedHand.forEach(tile => {
      tileCount[tile] = (tileCount[tile] || 0) + 1;
    });
    
    // 找出所有可能的组合（简化版，实际需要更复杂的算法）
    const tiles = [...sortedHand];
    
    // 找雀头
    for (let i = 0; i < tiles.length - 1; i++) {
      if (tiles[i] === tiles[i + 1]) {
        result.pairs.push(tiles[i]);
        tiles.splice(i, 2);
        break;
      }
    }
    
    // 找刻子和顺子（简化处理）
    while (tiles.length >= 3) {
      // 先找刻子
      if (tiles[0] === tiles[1] && tiles[0] === tiles[2]) {
        result.triplets.push(tiles[0]);
        tiles.splice(0, 3);
      } 
      // 再找顺子
      else if (tiles[0][1] !== 'z') {
        const num = parseInt(tiles[0][0]);
        const suit = tiles[0][1];
        const second = (num + 1) + suit;
        const third = (num + 2) + suit;
        
        const idx2 = tiles.indexOf(second);
        const idx3 = tiles.indexOf(third);
        
        if (idx2 !== -1 && idx3 !== -1) {
          result.sequences.push([tiles[0], second, third]);
          tiles.splice(idx3, 1);
          tiles.splice(idx2, 1);
          tiles.splice(0, 1);
        } else {
          break;
        }
      } else {
        break;
      }
    }
    
    return { ...result, tileCount, remainingTiles: tiles };
  };

  // 检查是否为七对子
  const isSevenPairs = (hand) => {
    if (hand.length !== 14) return false;
    const sortedHand = sortHand(hand);
    for (let i = 0; i < 14; i += 2) {
      if (sortedHand[i] !== sortedHand[i + 1]) return false;
    }
    return true;
  };

  // 检查是否为国士无双（十三幺）
  const isKokushi = (hand) => {
    if (hand.length !== 14) return false;
    const terminals = ['1m', '9m', '1p', '9p', '1s', '9s', '1z', '2z', '3z', '4z', '5z', '6z', '7z'];
    const handSet = new Set(hand);
    let hasAll = true;
    for (const tile of terminals) {
      if (!handSet.has(tile)) {
        hasAll = false;
        break;
      }
    }
    if (!hasAll) return false;
    
    // 检查是否有一张重复（十三面听牌）
    const tileCount = {};
    hand.forEach(tile => {
      tileCount[tile] = (tileCount[tile] || 0) + 1;
    });
    const counts = Object.values(tileCount);
    return counts.filter(c => c === 2).length === 1 && counts.filter(c => c === 1).length === 12;
  };

  // 检查是否为九莲宝灯
  const isChuuren = (hand) => {
    if (hand.length !== 14) return false;
    const sortedHand = sortHand(hand);
    // 检查是否只有一种花色
    const suits = new Set(sortedHand.map(t => t[1]));
    if (suits.size !== 1 || suits.has('z')) return false;
    
    const suit = sortedHand[0][1];
    const counts = {};
    sortedHand.forEach(t => {
      const num = t[0];
      counts[num] = (counts[num] || 0) + 1;
    });
    
    // 九莲宝灯：1112345678999 + 任意一张同花色
    if (counts['1'] >= 3 && counts['9'] >= 3) {
      let hasAll = true;
      for (let i = 2; i <= 8; i++) {
        if (!counts[i.toString()] || counts[i.toString()] < 1) {
          hasAll = false;
          break;
        }
      }
      return hasAll;
    }
    return false;
  };

  // 检测所有役种
  const detectYaku = (hand, kongs = [], isRiichi = false, isIppatsu = false) => {
    const yakuList = [];
    let fan = 0;
    const sortedHand = sortHand(hand);
    const analysis = analyzeHand(hand);
    const tileCount = analysis.tileCount;
    const isMenzenHand = kongs.length === 0;
    
    // 役满役种（优先检测）
    
    // 1. 国士无双（十三幺）
    if (isKokushi(hand)) {
      yakuList.push({ name: '国士无双', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 2. 九莲宝灯
    if (isChuuren(hand)) {
      yakuList.push({ name: '九莲宝灯', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 3. 四暗刻
    if (analysis.triplets.length === 4 && analysis.sequences.length === 0) {
      yakuList.push({ name: '四暗刻', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 4. 大三元
    const hasHaku = tileCount['5z'] >= 3;
    const hasHatsu = tileCount['6z'] >= 3;
    const hasChun = tileCount['7z'] >= 3;
    if (hasHaku && hasHatsu && hasChun) {
      yakuList.push({ name: '大三元', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 5. 大四喜
    const hasTon = tileCount['1z'] >= 3;
    const hasNan = tileCount['2z'] >= 3;
    const hasShaa = tileCount['3z'] >= 3;
    const hasPei = tileCount['4z'] >= 3;
    if (hasTon && hasNan && hasShaa && hasPei) {
      yakuList.push({ name: '大四喜', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 6. 字一色
    if (hand.every(t => t[1] === 'z')) {
      yakuList.push({ name: '字一色', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 7. 绿一色
    const greenTiles = ['2s', '3s', '4s', '6s', '8s', '6z'];
    if (hand.every(t => greenTiles.includes(t))) {
      yakuList.push({ name: '绿一色', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 8. 清老头
    const terminals = ['1m', '9m', '1p', '9p', '1s', '9s'];
    if (hand.every(t => terminals.includes(t)) && analysis.triplets.length === 4) {
      yakuList.push({ name: '清老头', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 9. 四杠子
    if (kongs.length === 4) {
      yakuList.push({ name: '四杠子', fan: 13, isYakuman: true });
      return { yakuList, fan: 13, isYakuman: true };
    }
    
    // 普通役种
    
    // 0. 立直（1番）- 门前清 + 听牌 + 宣布立直
    if (isRiichi && isMenzenHand) {
      yakuList.push({ name: '立直', fan: 1 });
      fan += 1;
      
      // 一发（1番）- 立直后第一张牌和牌
      if (isIppatsu) {
        yakuList.push({ name: '一发', fan: 1 });
        fan += 1;
      }
    }
    
    // 0.5. 门前清自摸和（1番）- 门前清 + 自摸
    if (isMenzenHand) {
      yakuList.push({ name: '门前清自摸和', fan: 1 });
      fan += 1;
    }
    
    // 1. 七对子（2番）
    if (isSevenPairs(hand)) {
      yakuList.push({ name: '七对子', fan: 2 });
      fan += 2;
    }
    
    // 2. 断幺九（1番）
    const isTanyao = hand.every(t => {
      const n = parseInt(t[0]);
      return t[1] !== 'z' && n > 1 && n < 9;
    });
    if (isTanyao && !isSevenPairs(hand)) {
      yakuList.push({ name: '断幺九', fan: 1 });
      fan += 1;
    }
    
    // 3. 平和（1番）- 4个顺子 + 非役牌雀头 + 门前清
    if (analysis.sequences.length === 4 && analysis.triplets.length === 0 && isMenzenHand) {
      const pairTile = analysis.pairs[0];
      if (pairTile && !['1z', '2z', '3z', '4z', '5z', '6z', '7z'].includes(pairTile)) {
        yakuList.push({ name: '平和', fan: 1 });
        fan += 1;
      }
    }
    
    // 4. 一盃口（1番）- 两个相同的顺子
    if (analysis.sequences.length >= 2) {
      const seqStrings = analysis.sequences.map(s => s.sort().join(','));
      const uniqueSeqs = new Set(seqStrings);
      if (seqStrings.length !== uniqueSeqs.size) {
        yakuList.push({ name: '一盃口', fan: 1 });
        fan += 1;
      }
    }
    
    // 5. 役牌（1番）- 白发中、场风、自风
    if (hasHaku) {
      yakuList.push({ name: '白', fan: 1 });
      fan += 1;
    }
    if (hasHatsu) {
      yakuList.push({ name: '发', fan: 1 });
      fan += 1;
    }
    if (hasChun) {
      yakuList.push({ name: '中', fan: 1 });
      fan += 1;
    }
    if (hasTon) {
      yakuList.push({ name: '东', fan: 1 });
      fan += 1;
    }
    if (hasNan) {
      yakuList.push({ name: '南', fan: 1 });
      fan += 1;
    }
    if (hasShaa) {
      yakuList.push({ name: '西', fan: 1 });
      fan += 1;
    }
    if (hasPei) {
      yakuList.push({ name: '北', fan: 1 });
      fan += 1;
    }
    
    // 6. 三暗刻（2番）
    if (analysis.triplets.length === 3) {
      yakuList.push({ name: '三暗刻', fan: 2 });
      fan += 2;
    }
    
    // 7. 三色同顺（2番）- 三种花色都有相同数字的顺子
    if (analysis.sequences.length >= 3) {
      const seqByNum = {};
      analysis.sequences.forEach(seq => {
        if (seq[0][1] !== 'z') {
          const num = seq[0][0];
          if (!seqByNum[num]) seqByNum[num] = new Set();
          seqByNum[num].add(seq[0][1]);
        }
      });
      // 检查是否有数字在三种花色中都出现
      for (const num in seqByNum) {
        if (seqByNum[num].size === 3) {
          yakuList.push({ name: '三色同顺', fan: 2 });
          fan += 2;
          break;
        }
      }
    }
    
    // 8. 一气通贯（2番）- 同一花色的123, 456, 789
    const suitGroups = {};
    analysis.sequences.forEach(seq => {
      if (seq[0][1] !== 'z') {
        const suit = seq[0][1];
        if (!suitGroups[suit]) suitGroups[suit] = [];
        suitGroups[suit].push(parseInt(seq[0][0]));
      }
    });
    for (const suit in suitGroups) {
      const nums = suitGroups[suit].sort();
      if (nums.includes(1) && nums.includes(4) && nums.includes(7)) {
        yakuList.push({ name: '一气通贯', fan: 2 });
        fan += 2;
        break;
      }
    }
    
    // 9. 对对和（2番）- 4个刻子
    if (analysis.triplets.length === 4) {
      yakuList.push({ name: '对对和', fan: 2 });
      fan += 2;
    }
    
    // 10. 三色同刻（2番）
    if (analysis.triplets.length >= 3) {
      const tripletNums = analysis.triplets
        .filter(t => t[1] !== 'z')
        .map(t => t[0]);
      const numCounts = {};
      tripletNums.forEach(n => {
        numCounts[n] = (numCounts[n] || 0) + 1;
      });
      if (Object.values(numCounts).some(c => c >= 3)) {
        yakuList.push({ name: '三色同刻', fan: 2 });
        fan += 2;
      }
    }
    
    // 11. 小三元（2番）
    const yakuhaiCount = [hasHaku, hasHatsu, hasChun].filter(Boolean).length;
    if (yakuhaiCount === 3 && (tileCount['5z'] === 2 || tileCount['6z'] === 2 || tileCount['7z'] === 2)) {
      yakuList.push({ name: '小三元', fan: 2 });
      fan += 2;
    }
    
    // 12. 混老头（2番）- 全是老头牌和字牌
    const allTerminalsOrHonors = hand.every(t => {
      const n = parseInt(t[0]);
      return t[1] === 'z' || n === 1 || n === 9;
    });
    if (allTerminalsOrHonors && analysis.triplets.length === 4) {
      yakuList.push({ name: '混老头', fan: 2 });
      fan += 2;
    }
    
    // 13. 混一色（3番）- 只有一种数牌花色 + 字牌
    const numberSuits = new Set(hand.filter(t => t[1] !== 'z').map(t => t[1]));
    const hasHonors = hand.some(t => t[1] === 'z');
    if (numberSuits.size === 1 && hasHonors) {
      yakuList.push({ name: '混一色', fan: 3 });
      fan += 3;
    }
    
    // 14. 清一色（6番）- 只有一种花色
    if (numberSuits.size === 1 && !hasHonors) {
      yakuList.push({ name: '清一色', fan: 6 });
      fan += 6;
    }
    
    // 15. 全带幺（2番）- 所有面子都包含1或9
    let allContainTerminal = true;
    for (const seq of analysis.sequences) {
      const nums = seq.map(t => parseInt(t[0]));
      if (!nums.includes(1) && !nums.includes(9)) {
        allContainTerminal = false;
        break;
      }
    }
    for (const trip of analysis.triplets) {
      const n = parseInt(trip[0]);
      if (trip[1] !== 'z' && n !== 1 && n !== 9) {
        allContainTerminal = false;
        break;
      }
    }
    if (allContainTerminal && analysis.sequences.length + analysis.triplets.length === 4) {
      yakuList.push({ name: '全带幺', fan: 2 });
      fan += 2;
    }
    
    // 16. 三杠子（2番）
    if (kongs.length === 3) {
      yakuList.push({ name: '三杠子', fan: 2 });
      fan += 2;
    }
    
    // 17. 小四喜（役满）- 东南西北中3个刻子+1个雀头
    const windTriplets = [hasTon, hasNan, hasShaa, hasPei].filter(Boolean).length;
    const windPair = tileCount['1z'] === 2 || tileCount['2z'] === 2 || tileCount['3z'] === 2 || tileCount['4z'] === 2;
    if (windTriplets === 3 && windPair) {
      // 确保四种风牌都有（3个刻子+1个雀头）
      const hasAllWinds = hasTon || tileCount['1z'] >= 2;
      const hasAllWinds2 = hasNan || tileCount['2z'] >= 2;
      const hasAllWinds3 = hasShaa || tileCount['3z'] >= 2;
      const hasAllWinds4 = hasPei || tileCount['4z'] >= 2;
      if (hasAllWinds && hasAllWinds2 && hasAllWinds3 && hasAllWinds4) {
        yakuList.push({ name: '小四喜', fan: 13, isYakuman: true });
        return { yakuList, fan: 13, isYakuman: true };
      }
    }
    
    // 如果没有检测到任何役种，返回无役
    if (fan === 0) {
      yakuList.push({ name: '无役（不能和牌）', fan: 0 });
    }
    
    return { yakuList, fan, isYakuman: false };
  };

  // --- 计算分数（完整版）---
  export const calculateScore = (hand, doraIndicators, uraDoraIndicators, kongs = [], isRiichi = false, isIppatsu = false) => {
    // 检测役种
    const yakuResult = detectYaku(hand, kongs, isRiichi, isIppatsu);
    
    if (yakuResult.fan === 0 && !yakuResult.isYakuman) {
      return { score: 0, fan: 0, yakuList: ['无役（不能和牌）'] };
    }
    
    // 宝牌计算
    let doraCount = 0;
    const allDoras = [...doraIndicators, ...uraDoraIndicators];
    
    const getNext = (tile) => {
      const num = parseInt(tile[0]);
      const suit = tile[1];
      if (suit === 'z') {
        if (num === 4) return '1z';
        if (num === 7) return '5z';
        return (num + 1) + 'z';
      }
      return (num % 9 + 1) + suit;
    };
  
    const activeDoraTiles = allDoras.map(getNext);
    hand.forEach(tile => {
      if (activeDoraTiles.includes(tile)) doraCount++;
    });
    
    // 构建役种列表
    let yakuList = yakuResult.yakuList.map(y => y.name);
    if (doraCount > 0) {
      yakuList.push(`宝牌 x${doraCount}`);
    }
    
    // 计算总番数
    let totalFan = yakuResult.fan + doraCount;
    
    // 如果是役满，直接返回最高分
    if (yakuResult.isYakuman) {
      return { 
        score: 200, 
        fan: totalFan, 
        yakuList,
        isYakuman: true 
      };
    }
    
    // 映射分数
    let score = 0;
    if (totalFan === 1) score = 10;
    else if (totalFan === 2) score = 20;
    else if (totalFan === 3) score = 35;
    else if (totalFan === 4) score = 50;
    else if (totalFan === 5) score = 70;
    else if (totalFan >= 6 && totalFan <= 7) score = 100;
    else if (totalFan >= 8 && totalFan <= 10) score = 150;
    else if (totalFan >= 11) score = 200; // 累计役满
    
    return { score, fan: totalFan, yakuList, isYakuman: false };
  };