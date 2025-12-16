import React, { useState, useEffect, useRef } from 'react';
import { createDeck, sortHand, canWin, calculateScore, canKong, getKongTile, hasYaku, isTenpai, isMenzen } from './utils/mahjongLogic';
import './App.css';

// 开源麻将图片地址前缀
const ASSET_URL = "/tiles";

// 将牌值转换为文件名
// 格式: 1m -> Man1, 2p -> Pin2, 1z -> Ton 等
const getTileFileName = (tileValue) => {
  if (!tileValue || tileValue.length < 2) return 'Blank';
  
  const num = tileValue[0];
  const suit = tileValue[1];
  
  // 字牌映射: 1z=东, 2z=南, 3z=西, 4z=北, 5z=白, 6z=发, 7z=中
  if (suit === 'z') {
    const honorMap = {
      '1': 'Ton',   // 东
      '2': 'Nan',   // 南
      '3': 'Shaa',  // 西
      '4': 'Pei',   // 北
      '5': 'Haku',  // 白
      '6': 'Hatsu', // 发
      '7': 'Chun'   // 中
    };
    return honorMap[num] || 'Blank';
  }
  
  // 数牌映射: m=万(Man), p=筒(Pin), s=索(Sou)
  const suitMap = {
    'm': 'Man',
    'p': 'Pin',
    's': 'Sou'
  };
  
  const suitName = suitMap[suit] || 'Blank';
  return `${suitName}${num}`;
};

const Tile = ({ value, onClick, selected, isDora }) => {
  const fileName = getTileFileName(value);
  const handleImageError = (e) => {
    // 如果图片加载失败，显示空白牌
    e.target.src = `${ASSET_URL}/Blank.svg`;
  };
  
  return (
    <div 
      className={`tile ${selected ? 'selected' : ''} ${isDora ? 'dora-display' : ''}`} 
      onClick={() => onClick && onClick(value)}
    >
      <img 
        src={`${ASSET_URL}/${fileName}.svg`} 
        alt={value} 
        onError={handleImageError}
      />
    </div>
  );
};

function App() {
  // 游戏状态
  const [totalScore, setTotalScore] = useState(0);
  const [deck, setDeck] = useState([]);
  const [hand, setHand] = useState([]);
  const [discards, setDiscards] = useState([]);
  const [doraIndicators, setDoraIndicators] = useState([]);
  const [selectedTileIndex, setSelectedTileIndex] = useState(-1);
  const [gameState, setGameState] = useState('INIT'); // INIT, PLAYING, WIN, LOSE_ROUND, GAME_CLEAR
  const [message, setMessage] = useState("欢迎来到单人麻将挑战！");
  const [winDetails, setWinDetails] = useState(null);
  const [kongs, setKongs] = useState([]); // 存储已杠的牌
  const [isRiichi, setIsRiichi] = useState(false); // 是否立直
  const [isIppatsu, setIsIppatsu] = useState(false); // 是否一发
  const [riichiDiscardCount, setRiichiDiscardCount] = useState(0); // 立直后出牌次数
  const [isAutoProcessing, setIsAutoProcessing] = useState(false); // 是否正在自动处理（防止重复）
  const processingRef = useRef(false); // 使用ref防止重复处理
  const scoredRef = useRef(false); // 使用ref防止重复计分
  const gameStateRef = useRef('INIT'); // 使用ref跟踪游戏状态，用于同步检查

  // 初始化一局游戏
  const startNewRound = () => {
    const newDeck = createDeck();
    const initialHand = newDeck.splice(0, 13);
    const initialDora = [newDeck.pop()]; // 翻一张宝牌指示牌
    
    // 开局时自动理牌
    const sortedInitialHand = sortHand(initialHand);
    
    setDeck(newDeck);
    setHand(sortedInitialHand);
    setDiscards([]);
    setDoraIndicators(initialDora);
    gameStateRef.current = 'PLAYING';
    setGameState('PLAYING');
    setMessage("请摸牌 (自动进行)");
    setWinDetails(null);
    setSelectedTileIndex(-1);
    setKongs([]); // 重置杠子
    setIsRiichi(false); // 重置立直状态
    setIsIppatsu(false); // 重置一发状态
    setRiichiDiscardCount(0); // 重置立直出牌计数
    setIsAutoProcessing(false); // 重置自动处理标志
    processingRef.current = false; // 重置ref标志
    scoredRef.current = false; // 重置计分标志
    
    // 自动摸第一张（使用理牌后的手牌）
    setTimeout(() => drawTile(newDeck, sortedInitialHand), 500);
  };

  // 摸牌逻辑
  const drawTile = (currentDeck, currentHand) => {
    // 检查游戏状态，如果已经结束，不再继续
    if (gameStateRef.current !== 'PLAYING') {
      return; // 游戏已结束，不再继续
    }
    
    if (currentDeck.length === 0) {
      if (gameStateRef.current === 'PLAYING') {
        gameStateRef.current = 'LOSE_ROUND';
        setGameState('LOSE_ROUND');
        setMessage("流局！牌山已空。扣除 10 分。");
        setTotalScore(s => Math.max(0, s - 10));
      }
      return;
    }

    // 防止重复处理
    if (processingRef.current) {
      return;
    }

    // 创建deck的副本，避免直接修改原数组
    const deckCopy = [...currentDeck];
    const nextTile = deckCopy.pop();
    const newHand = [...currentHand, nextTile]; // 此时手牌14张，刚摸的牌在最后
    
    // 只更新一次deck状态
    setDeck(deckCopy);
    
    // 立直后第一次摸牌，如果和牌就是一发
    if (isRiichi && riichiDiscardCount === 1 && canWin(newHand)) {
      setIsIppatsu(true);
    }
    
    setHand(newHand); // 摸牌后不自动理牌，保持刚摸的牌可见
    
    // 立直后自动处理：如果和牌就自动胡，否则自动出刚摸的牌
    if (isRiichi && !isAutoProcessing && !processingRef.current) {
      setIsAutoProcessing(true);
      processingRef.current = true; // 使用ref防止重复
      
      setTimeout(() => {
        // 再次检查，防止重复执行
        if (!processingRef.current) {
          return;
        }
        
        // 使用函数式更新获取所有最新状态，然后统一处理
        // 通过嵌套的setState回调获取所有状态，但避免在回调中调用其他setState
        setHand(latestHand => {
          // 验证手牌数量
          if (latestHand.length !== 14) {
            setIsAutoProcessing(false);
            processingRef.current = false;
            return latestHand;
          }
          
          // 获取其他状态
          setKongs(latestKongs => {
            setIsRiichi(latestRiichi => {
              if (!latestRiichi) {
                setIsAutoProcessing(false);
                processingRef.current = false;
                return latestRiichi;
              }
              
              setIsIppatsu(latestIppatsu => {
                setDoraIndicators(latestDora => {
                  setDeck(latestDeck => {
                    // 检查是否可以和牌
                    const canWinHand = canWin(latestHand);
                    const hasYakuHand = hasYaku(latestHand, latestKongs, latestRiichi, latestIppatsu);
                    
                    if (canWinHand && hasYakuHand) {
                      // 自动胡牌 - 确保只执行一次
                      // 再次检查处理标志和计分标志，防止重复执行
                      if (!processingRef.current || scoredRef.current || gameStateRef.current !== 'PLAYING') {
                        return latestDeck;
                      }
                      
                      // 立即设置计分标志，防止重复计分
                      scoredRef.current = true;
                      
                      // 立即重置处理标志，防止重复执行
                      setIsAutoProcessing(false);
                      processingRef.current = false;
                      
                      // 立即更新游戏状态ref，防止后续逻辑继续执行
                      // 先计算分数
                      const uraDora = latestDeck.length > 0 ? [latestDeck[latestDeck.length - 1]] : [];
                      const result = calculateScore(latestHand, latestDora, uraDora, latestKongs, latestRiichi, latestIppatsu);
                      
                      // 更新胜利详情
                      setWinDetails(result);
                      
                      // 更新分数和游戏状态（使用函数式更新确保原子性）
                      setTotalScore(prevScore => {
                        const newScore = prevScore + result.score;
                        
                        // 根据新分数更新游戏状态
                        if (newScore >= 100) {
                          gameStateRef.current = 'GAME_CLEAR';
                          setGameState('GAME_CLEAR');
                          setMessage("恭喜通关！你达到了100分！");
                        } else {
                          gameStateRef.current = 'WIN';
                          setGameState('WIN');
                          const yakumanMsg = result.isYakuman ? "【役满】" : "";
                          setMessage(`${yakumanMsg}立直自摸！+${result.score} 分`);
                        }
                        
                        return newScore;
                      });
                    } else {
                      // 自动出刚摸的牌（摸切）
                      const lastIndex = latestHand.length - 1;
                      const tileToDiscard = latestHand[lastIndex];
                      let discardHand = latestHand.filter((_, i) => i !== lastIndex);
                      
                      // 出牌后自动理牌
                      discardHand = sortHand(discardHand);
                      
                      // 重置处理标志（在更新状态之前）
                      setIsAutoProcessing(false);
                      processingRef.current = false;
                      
                      // 更新状态：弃牌、计数、手牌
                      // 使用函数式更新确保原子性，避免重复添加
                      setDiscards(prevDiscards => {
                        // 防止重复添加：检查最后一张弃牌是否相同
                        const lastDiscard = prevDiscards[prevDiscards.length - 1];
                        if (lastDiscard === tileToDiscard && prevDiscards.length > 0) {
                          return prevDiscards; // 已经添加过，不重复添加
                        }
                        return [...prevDiscards, tileToDiscard];
                      });
                      
                      setRiichiDiscardCount(prev => prev + 1);
                      
                      // 手牌更新：由于我们在setHand的回调中，需要延迟更新避免冲突
                      // 使用 requestAnimationFrame 确保在下一个渲染周期更新
                      requestAnimationFrame(() => {
                        // 检查游戏状态，如果已经结束，不再继续
                        if (gameStateRef.current !== 'PLAYING') {
                          return;
                        }
                        
                        setHand(discardHand);
                        setSelectedTileIndex(-1);
                        
                        // 继续摸牌 - 使用最新的deck状态
                        // 再次检查游戏状态，防止和牌后继续执行
                        if ((discardHand.length === 13 || discardHand.length === 10) && gameStateRef.current === 'PLAYING') {
                          setTimeout(() => {
                            // 再次检查游戏状态
                            if (gameStateRef.current !== 'PLAYING') {
                              return;
                            }
                            // 使用函数式更新获取最新的deck
                            setDeck(updatedDeck => {
                              drawTile([...updatedDeck], discardHand);
                              return updatedDeck; // drawTile内部会更新deck
                            });
                          }, 300);
                        }
                      });
                    }
                    
                    return latestDeck;
                  });
                  return latestDora;
                });
                return latestIppatsu;
              });
              return latestRiichi;
            });
            return latestKongs;
          });
          
          return latestHand;
        });
      }, 500);
    }
  };

  // 出牌逻辑
  const handleDiscard = (index) => {
    // 允许在14张（正常）或11张（杠后）时出牌
    // 检查游戏状态，如果已经结束，不再继续
    if ((hand.length !== 14 && hand.length !== 11) || gameState !== 'PLAYING' || gameStateRef.current !== 'PLAYING') return;
    
    // 立直后的限制：
    // - 第一次出牌（riichiDiscardCount === 0）：可以出任意一张（宣布立直时）
    // - 之后出牌（riichiDiscardCount > 0）：只能出刚摸的牌（摸切）
    if (isRiichi && hand.length === 14 && riichiDiscardCount > 0) {
      // 立直后摸牌后，只能出刚摸的牌（最后一张）
      const lastIndex = hand.length - 1;
      if (index !== lastIndex) {
        setMessage("立直后不能改张！只能出刚摸的牌。");
        setSelectedTileIndex(-1);
        return;
      }
    }

    const tileToDiscard = hand[index];
    let newHand = hand.filter((_, i) => i !== index);
    
    // 使用函数式更新，避免闭包问题
    setDiscards(prevDiscards => [...prevDiscards, tileToDiscard]);
    
    // 立直后出牌计数
    if (isRiichi) {
      setRiichiDiscardCount(prev => prev + 1);
    }
    
    // 出牌后自动理牌
    newHand = sortHand(newHand);
    
    setHand(newHand);
    setSelectedTileIndex(-1);

    // 正常出牌后（14张->13张）或杠后出牌（11张->10张）都需要继续摸牌
    // 正常情况：13张 -> 摸牌14张 -> 出牌13张 -> 摸牌14张...
    // 杠后情况：11张 -> 出牌10张 -> 摸牌11张 -> 出牌10张 -> 摸牌11张...
    // 立直后延迟时间可以短一些，因为会自动处理
    // 使用函数式更新获取最新的deck
    const delay = isRiichi ? 300 : 800;
    if (newHand.length === 13 || newHand.length === 10) {
      setTimeout(() => {
        // 检查游戏状态，如果已经结束，不再继续
        if (gameStateRef.current !== 'PLAYING') {
          return;
        }
        setDeck(currentDeck => {
          drawTile([...currentDeck], newHand);
          return currentDeck; // drawTile内部会更新deck
        });
      }, delay);
    }
  };

  // 立直逻辑
  const handleRiichi = () => {
    // 立直条件：13或14张手牌 + 听牌 + 门前清
    if ((hand.length !== 13 && hand.length !== 14) || !isTenpai(hand) || !isMenzen(kongs)) {
      setMessage("立直条件不满足：需要听牌且门前清！");
      return;
    }
    
    setIsRiichi(true);
    setRiichiDiscardCount(0);
    
    // 如果14张手牌时立直，需要先出牌（可以出任意一张）
    if (hand.length === 14) {
      setMessage("立直！请出牌（可以出任意一张）");
    } else {
      setMessage("立直！请摸牌");
    }
  };
  
  // 点击胡牌
  const handleWinClick = () => {
    if (!canWin(hand)) {
      setMessage("诈胡警告！当前牌型不满足胡牌条件。");
      return;
    }
    
    // 检查是否有役
    if (!hasYaku(hand, kongs, isRiichi, isIppatsu)) {
      setMessage("无役！不能和牌。");
      return;
    }
    
    // 计算分数 (包含里宝牌和杠子)
    const uraDora = [deck[deck.length - 1]]; // 模拟里宝牌
    const result = calculateScore(hand, doraIndicators, uraDora, kongs, isRiichi, isIppatsu);
    
    setWinDetails(result);
    const newScore = totalScore + result.score;
    setTotalScore(newScore);
    
    if (newScore >= 100) {
      gameStateRef.current = 'GAME_CLEAR';
      setGameState('GAME_CLEAR');
      setMessage("恭喜通关！你达到了100分！");
    } else {
      const yakumanMsg = result.isYakuman ? "【役满】" : "";
      gameStateRef.current = 'WIN';
      setGameState('WIN');
      setMessage(`${yakumanMsg}胡牌！+${result.score} 分`);
    }
  };

  // 杠的逻辑
  const handleKong = () => {
    if (!canKong(hand) || gameState !== 'PLAYING' || hand.length !== 14) return;

    const kongTile = getKongTile(hand);
    if (!kongTile) return;

    // 从手牌中移除4张相同的牌
    let newHand = hand.filter(tile => tile !== kongTile);
    
    // 将杠的牌添加到kongs数组中
    setKongs([...kongs, kongTile]);
    
    // 从牌山末尾摸岭上牌
    if (deck.length === 0) {
      if (gameStateRef.current === 'PLAYING') {
        gameStateRef.current = 'LOSE_ROUND';
        setGameState('LOSE_ROUND');
        setMessage("流局！牌山已空。扣除 10 分。");
        setTotalScore(s => Math.max(0, s - 10));
      }
      return;
    }

    const rinshanTile = deck.pop(); // 岭上牌
    newHand = [...newHand, rinshanTile];
    
    // 多翻一张里宝牌指示牌（从牌山末尾翻）
    if (deck.length > 0) {
      const newUraDora = deck.pop();
      setDoraIndicators([...doraIndicators, newUraDora]);
    }

    setDeck([...deck]);
    
    // 杠后自动理牌，然后需要出牌（手牌现在是11张，需要出到10张）
    const sortedHand = sortHand(newHand);
    setHand(sortedHand);
    setSelectedTileIndex(-1);
    setMessage(`暗杠！翻了一张里宝牌，请出牌`);
  };

  // 渲染
  return (
    <div className="game-container">
      {/* 顶部信息栏 */}
      <div className="header">
        <div className="score-box">
          <div className="label">当前分数</div>
          <div className="value">{totalScore} / 100</div>
        </div>
        <div className="info-box">
          <div>剩余牌数: {deck.length}</div>
          <div className="dora-box">
            <span>宝牌指示:</span>
            {doraIndicators.map((tile, i) => <Tile key={i} value={tile} isDora />)}
          </div>
        </div>
      </div>

      {/* 游戏区域 */}
      <div className="play-area">
        {/* 弃牌堆 */}
        <div className="river">
          {discards.map((tile, i) => <Tile key={i} value={tile} />)}
        </div>

        {/* 右下角显示暗杠的牌 */}
        {kongs.length > 0 && (
          <div className="kongs-display">
            <div className="kongs-label">暗杠:</div>
            <div className="kongs-tiles">
              {kongs.map((tile, i) => (
                <div key={i} className="kong-group">
                  <Tile value={tile} />
                  <Tile value={tile} />
                  <Tile value={tile} />
                  <Tile value={tile} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 状态提示 / 胜利弹窗 */}
        {(gameState === 'WIN' || gameState === 'LOSE_ROUND' || gameState === 'GAME_CLEAR') && (
          <div className="modal-overlay">
            <div className="modal">
              <h2>{message}</h2>
              {winDetails && (
                <div className="win-details">
                  <p>番数: {winDetails.fan}番</p>
                  <ul>{winDetails.yakuList.map((y, i) => <li key={i}>{y}</li>)}</ul>
                </div>
              )}
              {gameState === 'GAME_CLEAR' ? (
                <button onClick={() => { setTotalScore(0); startNewRound(); }}>重新挑战</button>
              ) : (
                <button onClick={startNewRound}>下一局</button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 底部手牌区 */}
      <div className="hand-area">
        <div className="message-bar">{message}</div>
        {/* 调试信息（开发时可见） */}
        {process.env.NODE_ENV === 'development' && gameState === 'PLAYING' && (
          <div style={{fontSize: '12px', color: '#aaa', marginTop: '5px'}}>
            手牌数: {hand.length} | 
            听牌: {isTenpai(hand) ? '是' : '否'} | 
            门前清: {isMenzen(kongs) ? '是' : '否'} | 
            已立直: {isRiichi ? '是' : '否'}
          </div>
        )}
        
        <div className="hand-tiles">
          {hand.map((tile, index) => (
            <div 
              key={index} 
              className={`hand-tile-wrapper ${index === hand.length - 1 && hand.length % 3 === 2 ? 'drawn-tile' : ''}`}
            >
              <Tile 
                value={tile} 
                selected={index === selectedTileIndex}
                onClick={() => {
                  if (gameState !== 'PLAYING') return;
                  
                  // 立直后的限制：
                  // - 第一次出牌（riichiDiscardCount === 0）：可以出任意一张（宣布立直时）
                  // - 之后出牌（riichiDiscardCount > 0）：只能出刚摸的牌（摸切）
                  if (isRiichi && hand.length === 14 && riichiDiscardCount > 0) {
                    // 立直后摸牌后，只能选择最后一张牌（刚摸的牌）
                    const lastIndex = hand.length - 1;
                    if (index !== lastIndex) {
                      setMessage("立直后不能改张！只能出刚摸的牌。");
                      return;
                    }
                  }
                  
                  if (selectedTileIndex === index) {
                    handleDiscard(index); // 第二次点击出牌
                  } else {
                    setSelectedTileIndex(index); // 第一次点击选中
                  }
                }} 
              />
            </div>
          ))}
        </div>

        <div className="controls">
          {gameState === 'INIT' && <button className="btn-start" onClick={startNewRound}>开始游戏</button>}
          {gameState === 'PLAYING' && (
            <>
              {!isRiichi && (hand.length === 13 || hand.length === 14) && isTenpai(hand) && isMenzen(kongs) && (
                <button 
                  className="btn-riichi" 
                  onClick={handleRiichi}
                >
                  立直
                </button>
              )}
              {isRiichi && (
                <div className="riichi-indicator">立直中</div>
              )}
              <button 
                className={`btn-win ${canWin(hand) && hasYaku(hand, kongs, isRiichi, isIppatsu) ? 'active' : 'disabled'}`} 
                onClick={handleWinClick}
                disabled={!canWin(hand) || !hasYaku(hand, kongs, isRiichi, isIppatsu)}
              >
                自摸胡牌
              </button>
              {canKong(hand) && !isRiichi && (
                <button 
                  className="btn-kong" 
                  onClick={handleKong}
                >
                  暗杠
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;