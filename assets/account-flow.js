/* Progress describes the portal only: a granted licence still has to be imported
   into Civil 3D. The website cannot observe that activation. */
export function accountFlow({ complete, primaryState = 'none', pendingCount = 0 }) {
  if (!complete) return {
    step: 0, title: 'Эхлээд мэдээллээ бөглөөрэй',
    detail: 'Нэр, компани эсвэл сургуулиа хадгалсны дараа лиценз хүсэх боломжтой.',
    action: 'Мэдээллээ бөглөх', target: '#profile-panel',
  };
  if (['active', 'expiring', 'future'].includes(primaryState)) return {
    step: 3, title: primaryState === 'future' ? 'Лиценз олгогдсон байна' : 'Таны лиценз бэлэн байна',
    detail: primaryState === 'future'
      ? 'Хүчинтэй болох огноогоо шалгаад лицензээ Civil 3D-ийн ZLWLICENSE цонхонд оруулна.'
      : 'Лицензээ хуулж эсвэл .lic файл татаад Civil 3D-ийн ZLWLICENSE цонхонд оруулна.',
    action: 'Лицензээ авах', target: '#profile-primary',
  };
  if (pendingCount > 0) return {
    step: 2, title: 'Хүсэлтийг хянаж байна',
    detail: 'Шийдвэрийг “Миний хүсэлтүүд”-ээс харна. Ихэвчлэн ажлын нэг өдрийн дотор шийдвэрлэнэ.',
    action: 'Хүсэлтийн явцыг харах', target: '#request-history',
  };
  return {
    step: 1, title: ['expired', 'revoked'].includes(primaryState)
      ? 'Дараагийн лицензийн хүсэлтээ гаргаарай' : 'Лицензийн хүсэлтээ илгээгээрэй',
    detail: 'Лиценз ашиглах компьютерийн ZLWLICENSE цонхноос хүсэлтийн кодоо бүтнээр нь хуулна.',
    action: 'Лиценз хүсэх', target: '#request-form',
  };
}
