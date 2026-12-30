import json,requests,pathlib,sys
base='http://127.0.0.1:8188/api'
w=json.load(open('H3-16GB.json',encoding='utf8'))['nodes'][-1]['widgets_values']
p={}
def node(i,c,**kw):
 p[str(i)]={'class_type':c,'inputs':kw}
 return [str(i),0]
v=node(119,'VAELoader',vae_name=w[7])
av=node(120,'VAELoader',vae_name=w[8])
m=node(127,'UNETLoader',unet_name=w[5],weight_dtype='default')
clip=node(128,'CLIPLoader',clip_name=w[6],type='minimax',device='default')
cond=node(131,'MiniMaxH3ImageToVideo',clip=clip,vae=v,prompt=w[0],width=384,height=224,length=22)
m=node(134,'LoraLoaderModelOnly',model=m,lora_name=w[10],strength_model=1.0)
m=node(151,'MiniMaxH3ContextWindows',model=m,context_length=124,context_overlap=39,fuse_method='pyramid',freenoise=True,split_conds_to_windows=False)
g=node(126,'BasicGuider',model=m,conditioning=cond)
noise=node(129,'RandomNoise',noise_seed=7361)
sampler=node(123,'KSamplerSelect',sampler_name='res_multistep')
sigmas=node(124,'BasicScheduler',model=m,scheduler='simple',steps=2,denoise=1.0)
lat=node(125,'SamplerCustomAdvanced',noise=noise,guider=g,sampler=sampler,sigmas=sigmas,latent_image=['131',1])
images=node(122,'VAEDecode',samples=lat,vae=v)
audio=node(121,'VAEDecodeAudio',samples=lat,vae=av)
vid=node(130,'CreateVideo',images=images,audio=audio,fps=24.)
node(170,'SaveVideo',video=vid,filename_prefix='video/H3_check',format='auto',**{'format.codec':'auto'})
if __name__=='__main__':
 r=requests.post(base+'/prompt',json={'prompt':p},timeout=60)
 print(r.status_code,r.text[:1500])
 if r.ok:pathlib.Path('test-id.txt').write_text(r.json()['prompt_id'])

