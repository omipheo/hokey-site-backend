const express = require('express');
const verifyToken = require('../middleware/verifyToken');
const upload = require('../middleware/upload');
const router = express.Router();
const { signIn } = require('../controllers/auth');
const api = require('../controllers/api');
const player = require('../controllers/player');
const goalie = require('../controllers/goalie');
const team = require('../controllers/team');
const rink = require('../controllers/rink');
const game = require('../controllers/game');
const event = require('../controllers/event');
const user = require('../controllers/user');
const list = require('../controllers/list');

// Default route
router.get('/', api.get);
router.get('/connect', api.connect);

// Sign-in route
router.post('/signin', signIn);

// Players api endpoints
router.get('/players', /*verifyToken,*/ player.getPlayers);
router.get('/players/details', player.getDetails);
router.get('/players/list', player.getPlayerList);
router.delete('/players/:id', /*verifyToken,*/ player.deletePlayer);
router.post('/players/add', /*verifyToken,*/ player.addPlayer);
router.put('/players/update',/*verifyToken,*/ player.updatePlayer);
router.put('/players/update-stats', player.updatePlayerStats);

// Goalies api endpoints
router.get('/goalies', /*verifyToken,*/ goalie.getGoalies);
router.get('/goalies/details', goalie.getDetails);
router.get('/goalies/team', /*verifyToken,*/ goalie.getTeamGoalies);
router.delete('/goalies/:id', /*verifyToken,*/ goalie.deleteGoalie);
router.post('/goalies/add', /*verifyToken,*/ goalie.addGoalie);
router.put('/goalies/update', /*verifyToken,*/ goalie.updateGoalie);

// Teams api endpoints
router.get('/teams', /*verifyToken,*/ team.getTeams);
router.get('/teams/list', team.getTeamList);
router.get('/teams/details', team.getDetails);
router.delete('/teams/:id', /*verifyToken,*/ team.deleteTeam);
router.post('/teams/add', upload.single('logo'), team.addTeam);
router.put('/teams/update', upload.single('logo'), team.updateTeam);

// Games api endpoints
router.get('/games', /*verifyToken,*/ game.getGames);
router.delete('/games/:id', /*verifyToken,*/ game.deleteGame);
router.post('/games/add', /*verifyToken,*/ game.addGame);
router.get('/games/current', game.getCurrentGame);
router.get('/games/details', game.getGameDetails);
router.put('/games/update-status', game.updateCurrentStatus);
router.put('/games/update-details', game.updateDetails);
router.put('/games/update', game.updateGame);
router.put('/games/dashboard', game.setDashboardGame);

//Rinks api endpoints
router.get('/rinks', /*verifyToken,*/ rink.getRinks);

//Events api endpoints
router.get('/events', event.getEvents);
router.post('/events/add', event.addEvent);
router.delete('/events/:id', event.deleteEvent);
router.put('/events/update', event.updateEvent);

//Users api endpoints
router.get('/users', user.getUsers);
router.post('/users/update', upload.single('avatar'), user.updateUser);
router.post('/users/add', upload.single('avatar'), user.addUser);
router.delete('/users/:id', user.deleteUser);
router.get('/users/logs', user.getLogs);

//Event List api endpoints
router.get('/lists/', list.getLists);
router.post('/lists/add', list.addList);
router.post('/lists/update', list.updateList);
router.delete('/lists/:id', list.deleteList);

router.get('/lists/events', list.getEvents);
router.post('/lists/events/add', list.addEvent);
router.post('/lists/events/update', list.updateEvent);
router.delete('/lists/events/:id', list.deleteEvent);

module.exports = router;
