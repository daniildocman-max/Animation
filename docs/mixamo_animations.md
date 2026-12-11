# Библиотека Mixamo-анимаций (стиль 3)

Файл `src/assets/characters/anims/mixamo_anims.glb` — 192 клипов. Подходит **любому** персонажу со скелетом Mixamo
(роль `hero` = Remy и все `Mixamo_Ch*` из `src/cast.js`): `hero.anim('SneakWalk2', t)`, смесь — `{ mix: 'Idle', k }`, разовые — `{ loop: false }`.
Ход вперёд (x/z) убран — персонажа двигает история со скоростью `hero.speed(name)` м/с (ноги не скользят); нужен исходный ход —
`castMember('hero', { rootMotion: true })`. Вертикаль (прыжки, лазанье) сохранена. Номера (`Idle2`, `Talking3`) — разные варианты одного движения.

«ход» — клип исходно двигался (персонажа надо перемещать), «↑/↓» — заметно меняет высоту.

## Ходьба и бег

`Charge` 5.7с · `CrouchLookAroundCorner` 3.0с · `CrouchStrafeRunLeft` 0.5с ход · `DrunkWalk` 3.0с ход · `DrunkWalkBackwards` 1.6с ход · `GoofyRunning` 0.6с ход · `InjuredWalk` 1.6с ход · `InjuredWalk1` 1.2с ход · `InjuredWalkLeftTurn` 2.0с ход · `InjuredWalking` 1.0с ход · `LeftStrafe1` 0.7с ход · `LeftStrafe2` 0.7с ход · `RightCoverSneak` 1.1с ход · `RightStrafe1` 0.7с ход · `Run` 0.7с ход · `Running1` 0.6с ход · `Running2` 0.7с ход · `Running3` 2.5с ход · `RunningBackward` 0.6с ход · `RunningCrawl` 0.7с ход · `SneakWalk2` 0.9с ход · `SneakWalk3` 1.1с ход · `SneakingForward` 1.7с ход · `SprintToWallClimb` 1.8с ход ↑ · `StrafeLeft` 1.0с ход · `StrafeRightStop` 2.1с ход · `TextingAndWalking` 3.3с ход · `Walk` 1.0с ход · `WalkStrafeLeft1` 1.5с ход · `WalkStrafeRight1` 1.5с ход · `Walking2` 2.5с ход · `Walking3` 1.6с ход · `WalkingWhileTexting` 4.0с ход

## Ползком, лазанье, плавание

`Cartwheel` 3.5с ход · `ClimbingDownWall` 2.0с ↓ · `ClimbingUpWall` 2.0с ↑ · `CrawlBackwardsInProne` 1.0с ход · `CrawlForward` 2.6с ход · `Crawling` 1.8с ход · `MovingBackwardInPronePosition` 1.9с ход · `ProneIdle` 4.9с · `ProneIdle1` 4.9с · `Swimming` 4.5с ход · `SwimmingToEdge` 5.0с ход · `TreadingWater` 3.0с · `VaultOverBox` 3.5с ход ↓ · `ZombieCrawl` 5.1с ход

## Прыжки, падения, удары по герою

`BigHitToHead` 1.6с · `Dodging` 1.6с · `Dodging1` 2.3с ход · `Dodging2` 2.2с ход · `DodgingRight` 1.4с · `FallOver` 2.0с ход ↓ · `FallingBackDeath` 2.6с ход ↓ · `FallingBackDeath1` 2.2с ход ↓ · `FallingIdle` 0.7с · `GettingUp` 2.7с ↑ · `HardLanding` 2.0с ход · `HardLanding1` 2.5с ход ↓ · `HeadHit` 1.4с · `HeadHit1` 1.4с · `HitOnBackOfHead` 3.7с ход · `HitOnSideOfHead` 3.3с ход · `HitReaction` 2.7с · `HitReaction1` 0.4с · `HitReaction2` 0.6с ход · `HitToHead` 2.5с ход ↓ · `Jump` 2.2с · `Jumping` 1.9с · `JumpingDown` 2.3с ход ↓ · `JumpingOverIntoCombat` 4.2с ход · `JumpingUp` 0.8с ход ↑ · `KnockedDown` 2.8с ход ↓ · `Reaction` 1.8с · `RibHit` 1.0с · `RifleRunToDying` 2.5с ход ↓ · `ShoveReaction` 3.0с · `SittingDodges` 8.9с · `SoccerTrip` 1.6с ход ↓ · `StandUp` 2.3с ход ↑ · `StandingReactDeathBackward` 3.6с ход ↓ · `StandingUp` 3.9с ↑ · `StomachHit` 1.2с · `Stunned` 2.1с ход ↓ · `Tripping` 2.1с ход ↓ · `Tripping1` 2.8с ход ↓

## Эмоции и общение

`Angry` 19.2с · `AngryGesture` 2.2с · `AngryPoint` 2.4с · `Cheering` 2.9с · `Clapping` 1.2с · `Clapping1` 1.2с · `Crying` 6.3с · `GolfPuttVictory` 8.3с ход · `LookAround` 13.3с · `LookingAround` 6.5с · `LookingAround1` 6.3с · `Pointing` 3.6с · `Pointing1` 2.8с · `Praying` 1.2с · `Praying1` 1.9с · `Praying2` 6.9с ↑ · `Praying3` 3.2с · `Rapping` 7.9с · `SadIdle` 2.7с · `SadIdle1` 2.8с · `SadIdle2` 4.0с · `Scared` 10.1с · `Shrugging` 2.0с · `SittingClap` 6.5с · `StandingCheering` 3.4с · `StrokeShrugging` 1.9с · `Talking` 3.9с · `Talking1` 3.8с · `Talking2` 5.2с · `Talking3` 10.3с · `TalkingOnPhone` 38.8с · `Terrified` 20.0с · `Terrified1` 20.0с · `Thankful` 3.0с · `Thinking` 4.2с · `Victory` 4.5с · `Victory1` 8.5с · `Waving` 0.5с · `Waving1` 3.2с

## Действия с предметами

`ButtonPushing` 3.2с · `CheckingDice` 7.6с · `DigAndPlantSeeds` 5.5с · `Digging` 4.8с · `Drinking` 8.9с · `GoalkeeperCatch` 1.3с ход · `GoalkeeperCatch1` 2.1с ход · `GoalkeeperCatch2` 2.7с ход · `Opening` 4.8с · `Opening1` 11.0с · `OpeningDoorInwards` 6.4с ход · `PickingUp` 9.6с · `PunchingBag` 3.2с · `Pushing` 2.7с ход · `Pushing1` 4.0с ход ↑ · `Texting` 18.5с · `TextingWhileStanding` 23.6с · `Throw` 2.2с · `ThrowObject` 4.9с · `Throwing` 5.6с ход · `Typing` 16.5с

## Сидя, лёжа, на коленях, позы

`Kneel` 10.8с · `KneelingDown` 2.8с ↓ · `KneelingIdle` 4.3с · `LayingNodding` 1.4с · `LayingSleeping` 1.7с · `LayingVomiting` 1.6с · `LyingDown` 5.7с ход · `MaleActionPose` 1.0с · `MaleActionPose1` 1.0с · `MaleCrouchPose` 1.0с · `MaleSittingPose` 1.0с · `SitToStand` 2.3с ход ↑ · `SittingIdle` 4.3с · `SittingIdle1` 10.9с · `SittingIdle2` 10.3с · `SleepingIdle` 17.6с · `SleepingIdle1` 6.9с · `StandToSit` 2.2с ход ↓

## Бой и оружие

`DropKick` 2.9с ход · `ElbowPunching` 1.7с · `Gunplay` 0.2с · `Gunplay1` 0.6с · `Gunplay2` 2.6с · `Gunplay3` 0.2с · `Gunplay4` 2.5с · `Kicking` 2.2с · `Kicking1` 2.2с · `Kicking2` 1.5с · `PistolIdle` 4.0с · `PistolIdle1` 1.3с · `PistolIdle2` 4.0с · `PistolKneelingIdle` 3.8с · `PistolKneelingIdle1` 3.8с · `RifleKneelToProne` 2.0с ↓ · `RifleProneToKneel` 2.0с ↑ · `RiflePunch` 2.8с · `RifleRun` 0.7с ход · `RifleStartRun` 1.7с ход · `Shooting` 1.2с · `Stab` 3.1с · `ZombiePunching` 3.8с

## Стоя (Idle)

`Idle` 8.3с · `Idle1` 2.0с · `Idle2` 8.3с · `Idle3` 8.3с

## Прочее

`LeftCoverSneak` 1.1с ход
