export class Sound{
 constructor(assets){this.assets=assets;this.player=new Audio();this.player.loop=true;this.player.volume=.25;this.url=null}
 async toggle(){if(!this.player.paused){this.player.pause();return 'Áudio pausado'}if(!this.url){const p=this.assets.keys().find(p=>/\.(ogg|mp3|wav|m4a)$/i.test(p));if(!p)return 'Nenhuma faixa compatível importada';this.url=URL.createObjectURL(this.assets.file(p));this.player.src=this.url}await this.player.play();return 'Áudio ativo'}
 close(){this.player.pause();this.player.removeAttribute('src');this.player.load();if(this.url)URL.revokeObjectURL(this.url);this.url=null}
}
