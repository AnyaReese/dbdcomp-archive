import {createRemoteJWKSet,jwtVerify} from 'jose';
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export async function googleEmail(token,clientId,key=keys){
  if(!token||!clientId)return '';
  const {payload}=await jwtVerify(token,key,{
    issuer:['accounts.google.com','https://accounts.google.com'],
    audience:clientId,algorithms:['RS256'],requiredClaims:['exp','iat','sub','email','email_verified']
  });
  if(payload.email_verified!==true||typeof payload.email!=='string'||!/@gmail\.com$/i.test(payload.email))return '';
  return payload.email.toLowerCase();
}
