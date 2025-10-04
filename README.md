# ♟️ Chess Game

A fully-featured chess game built with vanilla HTML, CSS, and JavaScript. Play against the AI or a friend with multiple board themes and customization options.

![Chess Game](https://img.shields.io/badge/Game-Chess-brightgreen)
![License](https://img.shields.io/badge/License-MIT-blue)

## 🧩 Technical Details

### Technologies Used
- **HTML5**: Semantic structure
- **CSS3**: Grid layout, custom properties, responsive design
- **Vanilla JavaScript**: No frameworks or dependencies

### Algorithms
- **Move Generation**: Piece-specific legal move calculation
- **Check Detection**: King safety validation
- **AI**: Minimax with alpha-beta pruning
- **Evaluation**: Material-based scoring with piece values

## 🎮 Features

### Core Gameplay
- **Complete Chess Rules**: All standard moves including castling, en passant, and pawn promotion
- **Move Validation**: Legal move highlighting and check detection
- **Game States**: Check, checkmate, and stalemate detection
- **Move History**: Full undo/redo capability

### AI Opponent
- **Smart AI**: Minimax algorithm with alpha-beta pruning
- **Configurable Difficulty**: 1-4 depth levels
- **Customizable Settings**: Choose which side AI plays and delay between moves

### Visual Features
- **30+ Board Themes**: Multiple color schemes including:
  - Classic wood (Default, Bronze Age, Maple)
  - Fantasy themes (Winterfell, Nether Portal, Elden Ring)
  - Pop culture (Matrix, Tron, Star Wars, Zelda)
  - Modern designs (Oceanic, Quartz, Frost)
- **Board Flipping**: Rotate board perspective
- **Responsive Design**: Works on desktop and mobile devices
- **Move Highlights**: Visual indicators for legal moves

### Interface
- **Capture Display**: Track captured pieces for both sides
- **Status Updates**: Current player turn and game state
- **Promotion Modal**: Choose promotion piece with elegant UI

## Screenshot

This is the main interface.

<p align="center"> <img src="ui.png" width="600"> </p>

## 🛠️ Installation

1. **Clone the repository**
   git clone https://github.com/Akshat03-ai/Chess-Game.git
   cd Chess-Game

2. **Open in browser**
   - Simply open `index.html` in your web browser


## 📁 Project Structure

chess-game/
├── index.html          # Main HTML file
├── styles.css          # All styling and themes
├── chess.js           # Game logic and AI
└── README.md          # This file

## 🎯 How to Play

### Basic Controls
- **Click** on a piece to select it
- **Click** on highlighted squares to move
- **Undo** button to take back moves
- **Reset** button to start a new game
- **Flip Board** to change perspective

### VS AI Settings
- Check "Play vs AI" to enable computer opponent
- Set AI depth (1-4) for difficulty
- Choose which color the AI plays
- Adjust AI thinking delay

### Board Themes
- Use the theme dropdown to change board appearance
- 30+ unique color schemes available
