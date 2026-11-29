// Shared sprite catalog. Placement and interaction identifiers belong to each room.
window.DungeonInteriorFurnitureV1 = Object.freeze({
  bed: 'assets/interiors/furniture/bed.png',
  wardrobe: 'assets/interiors/furniture/wardrobe.png',
  'wardrobe-open': 'assets/interiors/rental-room/reference/wardrobe-open.webp',
  'chest-open': 'assets/interiors/furniture/chest-front-painted-open.webp',
  chest: 'assets/interiors/furniture/chest-front-painted-closed.webp',
  desk: 'assets/interiors/furniture/desk-without-chair-v1.svg',
  chair: 'assets/interiors/furniture/chair-straight-painted-v4.svg?v=5-aligned',
  window: 'assets/interiors/rental-room/reference/window.webp',
  mirror: 'assets/interiors/furniture/mirror-wall-fit-v2.svg',
  ...Object.fromEntries(
    ['door', 'rug', 'lamp', 'shelves', 'left-shelf', 'wall-map', 'right-wall-map'].map(id => [
      id, 'assets/interiors/rental-room/reference/' + id + '.webp'
    ])
  )
});

// Front-facing thumbnails are presentation-only; scene placement sprites remain unchanged.
window.DungeonInteriorInvestigationIconsV1=Object.freeze({
 ...window.DungeonInteriorFurnitureV1,
 'washbasin':'assets/interiors/washroom/icon-basin-v1.svg',
 'wash-area':'assets/interiors/washroom/icon-stall-v1.svg',
 'washroom-mirror':'assets/interiors/furniture/mirror-wall-fit-v2.svg',
 'washroom-cabinet':'assets/interiors/washroom/icon-cabinet-v1.svg',
 "door": 'data:image/webp;base64,UklGRsoBAABXRUJQVlA4WAoAAAAQAAAAIQAALwAAQUxQSEYAAAARR0AmYJlMMBRQxiUiYn0sFKiNJKdJVQIxEaWoLglXOYePI/o/AR0rS0xZYHKpwirrrDHbILPC7OcK69/gzB7RWGdV43gVVlA4IF4BAAAwCQCdASoiADAAPqlKnkwmJCKiJzgLaMAVCWUAtvtCsPocL61bW6nhAnFB8IJJ2CcvgjTT7K8K9zu6bvEPV1LQxuy4MRFjhWl8BeCRCTqV+LpgAP7N1yuBwmR5W4KxmNVMqngksVWQSkVkd/RWI7gWVUBAXB+KnZXCh3W8oy79WhP9m8sXZWhzQOVSjXneuhrIFbQWt1+5PqGWIpOsq0kx4+pZv7edI1dsxaM+SAWHieJouSmSl/tJL/0BiNalPbMD8K+U8ebXVOhqYS2ER9lueArk4iwl8l0QHWjVujXe90+wgnXK032N9jwe5JWsEq6yaPU6amKx605/h7ahvO3oCqiw3uM+VwDKI8fjZAt3Od1gIcTaXtqF2JOnyTcb8zAGGKvk5vi2IP/g+FW7S3hevHGNGt+nILlTdE0uanRMBYf4Tec8euby8R+rToBb+WFkpITQIMW9NZxmU8QAAA==',
 "mirror": 'data:image/webp;base64,UklGRi4DAABXRUJQVlA4WAoAAAAQAAAAHgAALwAAQUxQSNcAAAARb6C4bSQ1tW+mY4iIAK5xc+JvIzIB1bZt1c0JM6tEcdI6ZhfZr6itay0zs2dmxejiOq4M53zNu+9sWRvR/wkg/UWc5B3NHYsoec08Igm/M7NqN+tYYeNRr8k5648surKJ6tdMtEz410rUYS2z0BGl0mZTMnXoaDEYaCC+c0DZx4En6znAjmdA2RcQ2wEUrsmGiSoyL1FVlvgPVKCqzEujLdm09ZxB1zygbAeI/RxgB6LsFYB9dSRQg0qIu+Pu77el+72/n7QQFXNLTcNRLhwhffGDeSxGRgBWUDggMAIAAJALAJ0BKh8AMAA+mUKWSSWkIiE1W/wAsBMJbACdMxMCz8BdHnANurzOWkAcCd+29CC5eQAqgRz45QV/d0s7p79YL5iiNZGxnzl4bumdzHr7+eJZxnwdBD4Rgt9sb4p4Lo7qf8CAAP65KKrbjuQnBJ7h7KgAw47t/Fw9D69Uhk/h1fkWssNV7/Nkk+VxS52PdjC1Dg1XHJ+E7dzX14+LnUlaoFazzY/Afp0GL1uZctBQULaasV4xmGerWQ/WQTdfPnV+JG93DGJ36lsPYsENYC8Ofwkfm+iasPCRMnJSz4uy4ed6dkiqY3qkfs2uV3BKiAZndxcVvfmTgNx7AcNnx9jkncF8DHSV6OPTkaOe3fgf97OGDqIuZe0tT7qeEQLlc2dQ/sPfCmj4aC81PlOxymg33IFAEIBI+W5Gb1xBn+TxKJ6i/AcP9f5BcP7oRSP/5adfuf/z/zLZaPdztSZ+9uZR4Ql8TDCoZVs/bkvaIuZ5S6k4yGU5toxH4njpCQNo1bK5LHLTcq0Ixfvv427B7/MRuSfcq7PLBefqTOfrfROCZ8XVk8FdJuMuON8ZmrXh5xYOl5txRWKFIRV/B/9stPNVMY7q6+AkxUcqdk3dILJJSDoJiQAwubIHKUMYJdZ59w5Y8SLC6q7+q9cFea1uv+ZQQxmkrElnPE7Lts3sALHqjE27BRIb8mVD2lAZ1Wx2VZmDyCj9s00L9MBvLvTD2RDIaWkn/p1UiEkFL0lEAAAA',
 "desk-lamp": 'data:image/webp;base64,UklGRoQDAABXRUJQVlA4WAoAAAAQAAAAHAAALwAAQUxQSBoBAAARb6CgbRs2VAD7fxERoMv40fXacsCxbe3Yc387Sfunslk7nT0Cp3NKpzQ6q7Ktr4pVWc9o3uf5vmgAEf2fAADlx2NrY7km8EHvREQPdgGcTTonIm0V8hkRDRjRjNDaP/GsaBYh6EMhp1BKbLpwzmlmJuSDIz/TTWI98yRpZuVdIpvyqcOlfOjwGwk24lBedViVbWnapJR+CWlgLwQbV8EVgE/h/EYcQgWXKmxx9cIIF4+WPguACs6f/UX1AEI+GcdZe92dBcCL8mC9tuHRCaBCKcAEMO8G0KS40AuMeoCUa6UjYsGEbRfKb0mMCrmxVn6SfHpUiDfS22bBl54HK/CuZ80EvOopAtCjJwFA0L7UbwWAkNZFZTLHDABWUDggRAIAAPALAJ0BKh0AMAA+oUKbSSYjoqEwCqjAFAlsAJ0zUAsTNrgQbDb6c8rple8q/tL6Kt3VHfKyvAvTBs1+gP+rm+AfsAxPyJMDxmVxHqwN9lkby9tfKksf3FcftzLlxDGgvt41NPxaWboAAP0gL3ADs+BfzDyqGJJh7xoGSIIT/9gZUstQT3EjpyEu7yqB5usgHeTRHx4ldlzkavpk9nPaxyWwjfbWaqsa69btJzy0+OSk1hjRp0t23p79LxTmnDuE1L759xGYp0/rBT4cSOQ0pf/ocmJO4lcmSGq52NIRzOsKUtJ89cK9Ec5HY2sReKvfma2HRiYoPeM9/qkT2KH/vPfD1j7u006EvWxPAbhxJ6T3VlaYgixuAQmd4id4njhFTURhdwtly/mvdmYZftkolmfyMUkN1AQTfVtCA+Kt2QtFtn4bZUOmVEG28AXtio+b0sMnWXkBFB5N/z61yH/5/vUR+Mr7Y86tARaghra5YmHzYUH0ry3R7w9By2cwYjxon8TQZq1iqnG8mKzHJxf2Fogr7SxNkTfuHe9EZTIZd4XNti2gT5s6NaHisdTZWU3iJBQp6ZJqWtyoYrns4qqzgd0GF/tFclZVTnVIo1uehlzi4qVGyfVQzqOUZHrzKnAJ53ctr2n/TrEr+cNbngHhBnptkhWx/v4+kzQHNlznNM1j3AIhFkJzmD+CMd98Qa2nVMZC8UV6PEYlF2I3zUzTWSXAYj0Th88DOhCg19K4oH2pFmtLuJCAVE7xghYTVCsFE568AAA='
});
